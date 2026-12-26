export function speechTextKey(text) {
  return String(text || '').normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
}

export function conjugationSpeech(person, form) {
  if (!form || form === '—') return '';
  if (person === 'je' && /^[aeiouyàâäéèêëîïôöùûühœ]/i.test(form) && !/^ha(?:is\b|ï)/iu.test(form)) return `j’${form}`;
  return `${person} ${form}`;
}

// In the present, -ayer allows both stems before silent e.
export function alternateSpelling(lemma,form){
 if(lemma!=='essayer'||!/^essa[iy]e(?:s|nt)?$/u.test(form))return '';
 return form.replace(/^essa([iy])/u,(_,stem)=>stem==='i'?'essay':'essai');
}
