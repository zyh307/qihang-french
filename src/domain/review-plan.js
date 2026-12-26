// Learning day is day one. Reviews through day 90 are anchored to that date.
export const REVIEW_DAYS=[2,4,7,15,30,60,90];
export const reviewStrategies=['smart','spelling','both'];
export function reviewStrategy(settings){
 if(reviewStrategies.includes(settings?.reviewStrategy))return settings.reviewStrategy;
 return settings?.reviewMode==='spelling'?'spelling':'smart';
}
const offsets=REVIEW_DAYS.map(n=>n-1),lastOffset=offsets.at(-1);
const longReviewIntervals=[30,60,90,120,180];
const recallOffset=15-1,minimumMasteryInterval=120,requiredLongReviewPasses=4;
const lateRetryDays=[[1,7],[1,3,7],[1,3,7,14]];
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
export function shiftDate(value,n){const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+n);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function elapsed(a,b){return Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000);}
function localToday(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function newReviewRecord(today){return {learnedAt:today,reviewAnchor:today,scheduleVersion:3,reviewIndex:0,due:shiftDate(today,1),known:false};}
export function nextReviewDate(form,settings={}){if(!form||form.known)return null;return [form.due,settings.reviewErrorRetry!==false?form.retryDue:null,...(form.remedialDates||[])].filter(v=>datePattern.test(v||'')).sort()[0]||null;}
export function nextNormalReview(anchor,today){
 const index=offsets.findIndex(n=>shiftDate(anchor,n)>today);
 if(index>=0)return {reviewIndex:index,due:shiftDate(anchor,offsets[index]),longReview:REVIEW_DAYS[index]>30};
 const cycle=Math.max(1,Math.floor((elapsed(anchor,today)-lastOffset)/30)+1);
 return {reviewIndex:offsets.length,due:shiftDate(anchor,lastOffset+cycle*30),longReview:true};
}
export function reviewHasExtraDue(form,today,settings){
 const retry=settings?.reviewErrorRetry!==false&&datePattern.test(form?.retryDue||'')&&form.retryDue<=today;
 return retry||!!form?.remedialDates?.some(date=>datePattern.test(date||'')&&date<=today);
}
export function reviewRequiresRecall(form,today){
 const anchor=form?.reviewAnchor||form?.learnedAt;
 return !!anchor&&today>=shiftDate(anchor,recallOffset);
}
export function isNormalReview(form,today){
 return !!form&&((!!form.due&&form.due<=today)||form.lastNormalReviewedAt===today);
}
// Keep only the next date in retryDue so older backups, reminders and smart
// grouping all use the same due date. One normal visit can raise one level.
export function scheduleReviewRetry(form,today){
 if(form.lastLateFailure===today)return;
 form.retryDue=shiftDate(today,1);
 if(!reviewRequiresRecall(form,today))return;
 form.lastLateFailure=today;
 form.lateRetryLevel=Math.min(lateRetryDays.length,(form.lateRetryLevel||0)+1);
}
function advanceRetry(form,today){
 if(!form.retryDue||form.retryDue>today)return;
 delete form.retryDue;
 const days=lateRetryDays[form.lateRetryLevel-1];
 if(!days||!datePattern.test(form.lastLateFailure))return;
 // Overdue visits collapse into today's practice, including a normal review.
 const age=elapsed(form.lastLateFailure,today);
 const offset=days.find(n=>n>age);
 if(offset)form.retryDue=shiftDate(form.lastLateFailure,offset);
}
export function completeReviewRecord(form,settings,today,failed,{adaptive=true,independentRecall=false}={}){
 if(!form.learnedAt){const remedialDates=form.remedialDates||[];Object.assign(form,newReviewRecord(today),{remedialDates});delete form.pendingLearning;}
 const anchor=form.reviewAnchor||form.learnedAt;
 // Only normal reviews start a new schedule. Extra visits consume it.
 const normalReview=isNormalReview(form,today);
 const firstNormalReviewToday=normalReview&&form.lastNormalReviewedAt!==today;
 if(adaptive&&normalReview&&today>=shiftDate(anchor,lastOffset)){
  if(failed)delete form.longReviewPasses;
  if(firstNormalReviewToday){
   const extraDue=reviewHasExtraDue(form,today,settings);
   const eligible=independentRecall&&!failed&&!extraDue;
   if(eligible)form.longReviewPasses=(form.longReviewPasses||0)+1;
   if(eligible&&form.longReviewInterval>=minimumMasteryInterval&&form.longReviewPasses>=requiredLongReviewPasses){
    Object.assign(form,{known:true,due:null,lastReviewedAt:today,lastNormalReviewedAt:today,scheduleVersion:3});
    delete form.retryDue;
    delete form.remedialDates;
    return;
   }
  }
  if(firstNormalReviewToday||failed){
   const previousInterval=longReviewIntervals.indexOf(form.longReviewInterval);
   const currentIndex=Math.max(0,previousInterval);
   const interval=longReviewIntervals[failed?0:Math.min(currentIndex+1,longReviewIntervals.length-1)];
   Object.assign(form,{reviewIndex:offsets.length,due:shiftDate(today,interval),longReview:true,longReviewInterval:interval});
  }
 }else if(firstNormalReviewToday)Object.assign(form,nextNormalReview(anchor,today));
 if(firstNormalReviewToday)form.lastNormalReviewedAt=today;
 if(settings.reviewErrorRetry===false)delete form.retryDue;
 else if(failed&&normalReview)scheduleReviewRetry(form,today);
 else advanceRetry(form,today);
 form.lastReviewedAt=today;form.known=false;form.scheduleVersion=3;
 if(form.remedialDates?.some(date=>date<=today)&&form.lastRemedialReviewedAt!==today){
  const dates=[...form.remedialDates].sort();dates.shift();let next=today;
  form.remedialDates=dates.map(date=>{const earliest=shiftDate(next,1);next=date>earliest?date:earliest;return next;});form.lastRemedialReviewedAt=today;
 }
}
export function migrateReviewPlans(data,today=localToday()){
 for(const r of Object.values(data.progress||{}))for(const f of Object.values(r.forms||{})){
  if(!datePattern.test(f.learnedAt||'')||f.scheduleVersion===3)continue;
  const anchor=datePattern.test(f.reviewAnchor||'')?f.reviewAnchor:datePattern.test(r.learnedAt||'')?r.learnedAt:f.learnedAt;
  f.reviewAnchor=anchor;f.scheduleVersion=3;
  if(f.known){f.due=null;delete f.retryDue;continue;}
  const reviewed=[f.lastNormalReviewedAt,f.lastReviewedAt].filter(d=>datePattern.test(d||'')&&d>=anchor&&d<=today).sort().at(-1);
  if(reviewed){Object.assign(f,nextNormalReview(anchor,reviewed));continue;}
  // Old counters could jump a young word straight into the 60-day stage.
  // Retain valid overdue dates, but never infer reviews that have not happened.
  const latest=nextNormalReview(anchor,today),age=elapsed(anchor,f.due),index=offsets.indexOf(age);
  const aligned=index>=0||age>lastOffset&&(age-lastOffset)%30===0;
  if(datePattern.test(f.due||'')&&aligned&&f.due<=latest.due){f.reviewIndex=index>=0?index:offsets.length;f.longReview=age>29;continue;}
  const oldIndex=Number.isInteger(f.reviewIndex)?Math.max(0,f.reviewIndex):0;
  const safeIndex=Math.min(oldIndex,latest.reviewIndex,offsets.length-1);
  f.reviewIndex=safeIndex;f.due=shiftDate(anchor,offsets[safeIndex]);f.longReview=offsets[safeIndex]>29;
 }
}
