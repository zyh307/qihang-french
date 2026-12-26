<template>
  <view :class="['app-frame','page-'+view,{'no-home-bar':!showHomeBar,'is-practicing':['practice','conjugation'].includes(view)&&activeMode==='vocabulary','is-oral':activeMode==='oral','is-grammar':activeMode==='grammar'}]">
    <view class="main-area" :inert="settingsOpen||quickImportOpen||learningAdjustOpen||modeDrawerOpen||!!lessonNoteEditor||undefined" :aria-hidden="settingsOpen||quickImportOpen||learningAdjustOpen||modeDrawerOpen||!!lessonNoteEditor||undefined">
      <header v-if="showHomeBar" class="topbar"><view class="mode-switch-space" aria-hidden="true"/><view class="mobile-brand"><image class="brand-mark small app-icon" :src="appIcon" mode="aspectFit" :alt="appManifest.name" /><text>{{ appManifest.name }}</text></view><view class="desktop-caption"><text>{{ appManifest.name }}</text><text>Cap sur le français</text></view><view class="topbar-actions"><text v-if="!studyView" class="date-label">{{ dateLabel }}</text></view></header>
      <view ref="mainFadeStage" class="fade-stage fade-fill">
      <Transition :name="view==='lessons'?'lesson-entrance':'page-fade'" @before-leave="retireFadePane">
      <main v-if="activeMode==='oral'" key="oral" class="content oral-content"><OralMode :master-sound="data.settings.masterSound!==false" @restore-file="restore" @home="oralHome=$event" @notice="notice" @modes="modeDrawerOpen=true" @settings="openSettings" /></main>
      <main v-else-if="activeMode==='grammar'" key="grammar" class="content grammar-content"><GrammarMode @home="grammarHome=$event" ref="grammarMode" :settings="grammarSettings" :active="!settingsOpen&&!modeDrawerOpen" @notice="notice" @settings="openSettings" /></main>
      <main v-else :key="mainPaneKey" class="content" :class="{ 'home-content': view==='books', 'practice-content': ['practice','conjugation'].includes(view) }">
        <view v-if="fatal" class="glass empty-state"><Icon name="info" /><Bi zh="本地记录暂时无法读取" fr="Les données locales sont inaccessibles." /><text>{{ fatal }}</text><button hover-class="none" class="button primary" @click="load"><Bi zh="重试" fr="Réessayer" /></button></view>
        <template v-else-if="!ready"><view class="glass empty-state"><view class="spinner" /><Bi zh="正在打开学习空间" fr="Ouverture de votre espace…" /></view></template>
        <template v-else-if="view==='books'"><HomeDashboard :learn-size="preferredGroupSize(data.settings)" :review-size="preferredGroupSize(data.settings,'review')" @learning-adjust="openLearningAdjust" :book-id="selectedBookId" :book-title="selectedBookTitle" :lesson-id="currentPackage?.lesson.id" :total="currentStats?.total||0" :completed="currentStats?.completed||0" :today="todayCount" :due="dueReviewCount" :review-in-progress="hasReviewInProgress" :review-badge="!!practiceBadges.review?.pending" :busy="busy" :last-label="lastPractice?.label" @book="view='manuals'" @lesson="chooseLesson" @recite="openRecitation()" :practice-loading="practiceEntryLoading" @practice="enterLearningPractice" @review="startTodayReview" @resume="resumeLastPractice" /></template>
        <template v-else-if="view==='manuals'"><view class="picker-heading"><button hover-class="none" class="icon-button back-control" @click="navigate('books')" aria-label="返回 / Retour"><Icon name="back" /></button><view class="page-heading"><h1>教材<span>Manuels</span></h1></view></view><BookPicker show-imported :selected="selectedBookId" :lessons="inspireLessons.length" :book-counts="bookLessonCounts" :imported="importedCourses.filter(p=>p.book.id==='imported').length" @select="selectBook" /></template>
        <template v-else-if="view==='lessons'"><view class="picker-heading"><button hover-class="none" class="icon-button back-control" @click="navigate('books')" aria-label="返回 / Retour"><Icon name="back" /></button><view class="page-heading"><h1>Lesson<span>{{ selectedBookTitle||'Inspire 1' }}</span></h1></view></view><view v-if="['imported'].includes(selectedBookId)" class="imported-course-actions"><button class="text-button" hover-class="none" @click="newImportLesson"><Icon name="plus"/><Bi zh="新增 Lesson" fr="Nouvelle leçon" small/></button><button class="button secondary" hover-class="none" @click="openWordImport()"><Icon name="plus"/><Bi zh="导入单词" fr="Importer" small/></button></view><view v-if="['imported'].includes(selectedBookId)&&!lessonEntries.length" class="empty-state glass"><Icon name="cards"/><Bi zh="导入单词，开始学习" fr="Importez vos premiers mots"/></view><LessonPicker :loading="lessonLoading" :entries="lessonEntries" :selected="selectedKey" @select="selectLesson" @preview="openLesson" @pin="toggleLessonPin" @add="openWordImport" /></template>
        <template v-else-if="view==='lesson' && currentPackage">
          <button hover-class="none" class="back-link" @click="navigate('lessons')"><Icon name="back" /><Bi zh="返回课次" fr="Toutes les leçons" inline /></button><view class="page-heading"><view><text class="eyebrow">{{ currentPackage.book.title }} · {{ currentPackage.lesson.id }}</text><h1>{{ currentPackage.lesson.title.split(' · ')[0] }}<span>{{ currentPackage.lesson.title.split(' · ')[1] || '单词 · Vocabulaire' }}</span></h1></view><view class="lesson-header-actions"><button hover-class="none" v-if="!currentPackage.importedLesson||!isCompletedImportedLesson(data,currentPackage.lesson.id)" class="icon-button lesson-add" @click="openWordImport(currentPackage)" aria-label="添加单词 / Ajouter des mots"><Icon name="plus"/></button><button hover-class="none" class="help-inline" @click="help='learning'" aria-label="学习帮助 / Aide"><text>?</text></button></view></view>
          <button v-if="currentPackage.importedLesson" class="lesson-preview-note button secondary" hover-class="none" @click="editImportedLessonNote(currentPackage)"><Icon name="edit"/><Bi zh="备注" fr="Note" small /></button>
          <view class="lesson-summary glass"><view v-for="stat in [{key:'practice',zh:'待学',fr:'à apprendre'},{key:'review',zh:'复习本',fr:'à réviser'},{key:'known',zh:'已会',fr:'acquis'}]" :key="stat.key"><strong>{{ currentStats[stat.key] }}</strong><Bi :zh="stat.zh" :fr="stat.fr" small /></view></view>
          <view v-if="visibleWords.length" class="lesson-word-list glass"><view v-for="word in visibleWords" :key="word.id"  :class="['lesson-word-row',{'is-learned':getProgress(data,currentPackage,word).notebook!=='practice'}]"><button hover-class="none" class="lesson-word-main" :data-notebook-key="wordKey(currentPackage,word)" @click="openWordPreview(currentPackage,word)"><text lang="fr">{{ word.forms.map(f=>displayForm(word,f)).join(' / ') }}</text><view class="lesson-word-info"><text class="pos">{{ cardPartOfSpeech(word) }}</text><Bi v-if="currentPackage.importedLesson&&getProgress(data,currentPackage,word).notebook!=='practice'" :zh="wordNotebookLabel(currentPackage,word).zh" :fr="wordNotebookLabel(currentPackage,word).fr" small/><text v-if="currentPackage.importedLesson&&!word.conjugation" class="imported-date">{{ data.importedWords?.[wordKey(currentPackage,word)]?.date }}</text></view><Icon name="arrow" /></button><button hover-class="none" :class="['icon-button','favorite',{marked:data.favorites[wordKey(currentPackage,word)]}]" v-if="!word.conjugation" @click="favorite(word)" :aria-label="data.favorites[wordKey(currentPackage,word)]?'取消收藏 / Retirer des favoris':'收藏 / Ajouter aux favoris'"><SuccessIcon name="heart" :active="!!data.favorites[wordKey(currentPackage,word)]" :item-key="'word:'+(word.lexiconId||word.id)" /></button><button v-if="word.lessonAddition" hover-class="none" class="icon-button remove-lesson-word" @click="requestRemoveLessonWord(packageKey(currentPackage),word.id)" aria-label="移出本课 / Retirer de cette leçon"><Icon name="trash"/></button><button v-if="currentPackage.importedLesson&&!word.conjugation" hover-class="none" class="icon-button remove-imported" @click="requestRemoveImported(wordContext(data,currentPackage,word))" aria-label="移出导入本 / Retirer"><Icon name="trash"/></button></view></view>
          <view v-if="!visibleWords.length" class="empty-state glass"><Bi zh="没有找到这个词" fr="Aucun mot trouvé." /></view>
          <view class="lesson-management"><button hover-class="none" class="text-button" :class="{marked:data.pinnedLessons?.[packageKey(currentPackage)]}" @click="toggleLessonPin(currentPackage)"><SuccessIcon name="star" :active="!!data.pinnedLessons?.[packageKey(currentPackage)]" :item-key="'lesson:'+packageKey(currentPackage)" /><Bi zh="重点 Lesson" fr="Prioritaire" small /></button></view>
          <view class="lesson-dock glass learning-choice-dock" :class="{'practice-action-pending':practiceEntryLoading}"><button hover-class="none" class="button primary" :disabled="busy" @click="openRecitation()"><Icon name="cards" /><Bi zh="开始背诵" fr="Mémoriser" /></button><button hover-class="none" class="button secondary" :class="{'practice-pending-action':practiceEntryLoading}" :aria-busy="practiceEntryLoading" :disabled="busy" @click="enterLearningPractice()"><Icon name="edit" /><Bi zh="直接练习" fr="Pratiquer" /></button></view>
        </template>
        <template v-else-if="view==='recite'&&currentPackage"><view class="recitation-top"><button hover-class="none" class="icon-button back-control" @click="navigate(importedReciting?importedOrigin:recitationOrigin)" aria-label="返回 / Retour"><Icon name="back" /></button><view><text>{{ currentPackage.lesson.id }}</text><Bi zh="背诵" fr="Mémoriser" small /></view><text class="muted">{{ currentStats.completed }} / {{ currentStats.total }}</text></view><RecitationPanel :key="importedReciting?.ids.join(',')||selectedKey" :pkg="currentPackage" :data="data" :playing="playing" :busy="busy" @audio="play" @audio-stop="stopPlaying" @detail="openWordPreview(currentPackage,$event)" :practice-loading="practiceEntryLoading" @practice="enterLearningPractice" @import-words="openWordImport(currentPackage)" /></template>
        <template v-else-if="view==='conjugation'&&activeConjugation"><ConjugationPractice ref="conjugationPanel" :settings="data.settings" @setting="setSetting" :built-in-keyboard="data.settings.builtInKeyboard!==false" :motion="data.settings.wordMotion" :state="activeConjugation" :today-review-done="dueReviewCount===0" :busy="busy" @close="closeConjugationPractice" @answer="submitConjugation" @continue="continueConjugation" @hint="showConjugationHint" @audio="play"/></template>
        <template v-else-if="view==='practice' && currentPackage && currentSession">
          <view class="practice-top"><button hover-class="none" class="icon-button back-control" @click="backFromPractice" aria-label="返回 / Retour"><Icon name="back" /></button><view class="practice-location"><text>{{ currentSession.mode==='review'?'复习 · Révision':currentSession.mode==='errors'?'错题 · Erreurs':currentSession.mode==='favorites'?'收藏 · Favoris':currentSession.importedPractice?currentImportedCourse?.lesson.id:currentPackage.lesson.id }}</text><text v-if="practiceSubtitle" class="muted">{{ practiceSubtitle }}</text></view><text class="practice-count">{{ overallProgress.completed }} / {{ overallProgress.total }}</text><template v-if="answerQuestion&&activeWord"><button class="icon-button favorite practice-favorite" hover-class="none" :class="{marked:activePracticeFavorite}" :aria-pressed="activePracticeFavorite" :aria-label="activePracticeFavorite?'取消收藏 / Retirer des favoris':'收藏单词 / Ajouter aux favoris'" :disabled="busy" @click.stop="togglePracticeFavorite"><SuccessIcon name="heart" :active="activePracticeFavorite" :item-key="'word:'+(activeWord.lexiconId||activeWord.id)" /></button><PracticeSettings :settings="data.settings" :kind="answerQuestion.kind" :question-key="answerQuestion.id" :article="!!spellingParts(activeWord,activeForm).prefix" :busy="busy" @setting="setSetting"/></template><button v-if="canRegroupLearning(presentedSession)" hover-class="none" class="icon-button regroup-learning" :aria-disabled="busy||!!knownPresentation" @click="requestLearningRegroup" aria-label="重置分组 / Refaire les séries" title="重置分组"><Icon name="repeat"/></button></view>
          <view class="session-progress"><view :style="{width:overallProgress.percent+'%'}" /></view>
          <view class="fade-stage fade-fill"><Transition name="round-step" @before-leave="retireFadePane"><view v-if="presentedSession.phase==='done'" :key="'complete:'+presentedSession.id" class="completion glass">
            <view class="completion-icon"><Icon name="check" /></view><h1>{{ todayReviewFinished?'真棒，已完成今日复习':lessonFinished?'本课完成':currentSession.deferredWordIds?.length?'本轮结束':'本轮完成' }}<span>{{ todayReviewFinished?'Bravo, les révisions du jour sont terminées !':lessonFinished?'Leçon terminée':'Session terminée' }}</span></h1>
            <view class="completion-stats"><view><strong>{{ currentSession.doneWords.length }}</strong><Bi zh="已完成" fr="mots terminés" small /></view><view><strong>{{ currentSession.stats.attempts?Math.round(currentSession.stats.correct/currentSession.stats.attempts*100)+'%':'—' }}</strong><Bi zh="正确率" fr="réussite" small /></view></view>
            <view v-if="newKnownEntries.length" class="new-known-summary"><Bi :zh="`新加入已会本 · ${newKnownEntries.length}`" fr="Nouveaux acquis" small /><button v-for="entry in newKnownEntries" :key="wordKey(entry.p,entry.w)" hover-class="none" @click="openWordPreview(entry.p,entry.w)"><text lang="fr">{{ entry.w.forms.map(f=>displayForm(entry.w,f)).join(' / ') }}</text><text>{{ entry.w.meanings.join('；') }}</text><Icon name="arrow" /></button></view>
            <view class="completion-actions"><button hover-class="none" class="button secondary back-action" @click="backFromPractice"><Icon name="back" /><Bi zh="返回" fr="Retour" small /></button><button hover-class="none" v-if="currentSession.pending.length" class="button primary" :class="{'practice-pending-action':practiceEntryLoading}" :aria-busy="practiceEntryLoading" :disabled="busy" @click="continuePractice"><Icon name="arrow" /><Bi zh="继续练习" fr="Continuer" small /></button><button hover-class="none" v-else-if="currentSession.dictionaryPractice" class="button primary" @click="backFromPractice"><Bi zh="返回" fr="Retour" small/><Icon name="arrow"/></button><button hover-class="none" v-else-if="currentSession.importedPractice" class="button primary" :disabled="busy" @click="currentStats?.practice?startImportedExercises():startNextLesson()"><Bi :zh="currentStats?.practice?'继续练习':nextLesson?'下一课时':'选择 Lesson'" :fr="currentStats?.practice?'Continuer':nextLesson?'Leçon suivante':'Choisir une leçon'" small/><Icon name="arrow"/></button><button hover-class="none" v-else-if="currentSession.mode==='review'" class="button primary" @click="hasDueConjugations?openConjugationPractice(null,'review'):navigate('books')"><Bi :zh="hasDueConjugations?'变位复习':'首页'" :fr="hasDueConjugations?'Conjugaison':'Accueil'" small /><Icon name="check" /></button><button hover-class="none" v-else-if="currentSession.mode==='errors'&&pendingConjugations(data,null,'errors').length" class="button primary" @click="openConjugationPractice(null,'errors')"><Icon name="grammar"/><Bi zh="变位错题" fr="Conjugaison" small/></button><button hover-class="none" v-else-if="currentSession.mode==='favorites'&&pendingConjugations(data,null,'favorites').length" class="button primary" @click="openConjugationPractice(null,'favorites')"><Icon name="grammar"/><Bi zh="变位收藏" fr="Conjugaisons favorites" small/></button><button hover-class="none" v-else-if="pendingLessonConjugations" class="button primary" :disabled="busy" @click="openConjugationPractice(currentPackage)"><Icon name="grammar"/><Bi zh="变位练习" fr="Conjuguer" small/></button><button hover-class="none" v-else-if="lessonFinished" class="button primary" :disabled="busy" @click="startNextLesson"><Bi :zh="nextLesson?'下一课时':'选择 Lesson'" :fr="nextLesson?'Leçon suivante':'Choisir une leçon'" small /><Icon name="arrow" /></button><button hover-class="none" v-else class="button primary" @click="backFromPractice"><Icon name="back" /><Bi zh="返回" fr="Retour" small /></button></view>
          </view>
          <PracticePanel v-else-if="activeWord&&activeForm" ref="practicePanel" :key="currentSession.id" :pkg="currentPackage" :source-pkg="activeSourcePackage" :source-label="wordSourceLabel(currentPackage,activeWord)" :session="presentedSession" :word="activeWord" :form="activeForm" :known="getProgress(data,currentPackage,activeWord).notebook==='known'" :allow-remove="false" @remove="removePracticeImported" @primary-meaning="choosePrimaryMeaning($event,{p:currentPackage,w:activeWord})" :favorite="!!data.favorites[wordKey(currentPackage,activeWord)]" :playing="playing" :busy="busy" :motion="data.settings.wordMotion" :article-mode="data.settings.articleMode||'choice'" :built-in-keyboard="data.settings.builtInKeyboard!==false" :show-choice-french="data.settings.showChoiceFrench!==false" @answer="answer" @option-detail="openPracticeOption" @next="next" @hint="hint" @retry-hint="retryHint" @known="markKnown" @favorite="favorite" @audio="play" @audio-stop="stopPlaying" /><view v-else class="completion glass"><Bi zh="暂无待练题" fr="Aucun exercice disponible"/><button class="button secondary" hover-class="none" @click="backFromPractice"><Bi zh="返回" fr="Retour" small/></button></view></Transition></view>
        </template>
        <template v-else-if="view==='notebook'">
          <view class="page-heading">
            <view><h1>词本<span>Carnets</span></h1></view>
            <view class="notebook-heading-actions">
              <button v-if="notebookTab==='review'||notebookTab==='known'" hover-class="none" class="notebook-export" :disabled="exportingNotebook||busy" aria-label="导出整本 Word / Exporter le carnet Word" @click="exportNotebook">
                <Icon name="download"/>{{ exportingNotebook?'导出中…':search.trim()?'导出整本':'导出 Word' }}
              </button>
              <button hover-class="none" class="help-inline" @click="help='notebook'" aria-label="词本帮助 / Aide"><text>?</text></button>
            </view>
          </view>
          <view class="tabs notebook-tabs"><button hover-class="none" v-for="tab in notebookTabs" :key="tab.id" :class="{active:notebookTab===tab.id}" @click="notebookTab=tab.id"><Bi :zh="tab.zh" :fr="tab.fr" small /><view v-if="tab.id==='errors'&&practiceBadges.errors?.pending" class="practice-badge" aria-label="有待练词 / À pratiquer" /></button></view>
          <WordSearchField ref="notebookSearchField" v-model="search" placeholder="搜索词本 / Rechercher un mot" label="搜索词本 / Rechercher un mot"/>
          <view class="fade-stage fade-fill">
          <Transition name="page-fade" @before-leave="retireFadePane">
          <view :key="notebookTab" class="fade-fill">
          <view v-if="notebookTab==='review'" class="glass daily-review-dock"><Bi :zh="dueReviewCount+' 个到期词'" :fr="dueReviewCount+' mots à revoir'" /><button hover-class="none" class="button primary notebook-practice-action" :disabled="busy||(!dueReviewCount&&!hasReviewInProgress)" @click="startTodayReview"><Icon name="repeat" /><Bi :zh="hasReviewInProgress?'继续复习':'开始复习'" :fr="hasReviewInProgress?'Reprendre':'Réviser'" small /></button></view>
          <view v-if="notebookTab==='errors'" class="glass errors-practice-dock"><button hover-class="none" class="toggle-row" @click="setSetting('errorAutoRemove',data.settings.errorAutoRemove===false)"><Bi zh="复习两次后移出" fr="Retirer après 2 révisions" small /><SpringToggle :on="data.settings.errorAutoRemove!==false" /></button><button hover-class="none" class="button primary notebook-practice-action" :disabled="busy||(!errorWordCount&&!hasErrorsInProgress)" @click="startErrors"><Icon name="repeat" /><Bi :zh="hasErrorsInProgress?'继续错题':'练习错题'" :fr="hasErrorsInProgress?'Reprendre':'Corriger'" small /><view v-if="practiceBadges.errors?.pending" class="practice-badge" aria-label="有待练错题 / Erreurs à réviser" /></button></view>
          <view v-if="['imported'].includes(notebookTab)" class="glass daily-review-dock"><button class="button secondary" @click="openWordImport(null,true)"><Icon name="search"/><Bi zh="搜索导入" fr="Rechercher" small/></button><button class="button primary" @click="startImportedPractice"><Icon name="cards"/><Bi zh="开始学习" fr="Apprendre" small/></button></view>
          <view v-if="notebookTab==='favorites'" class="glass daily-review-dock"><Bi :zh="favoriteWordCount+' 个收藏词'" :fr="favoriteWordCount+' mots favoris'" /><button hover-class="none" class="button primary notebook-practice-action" :disabled="busy||(!favoriteWordCount&&!hasFavoritesInProgress)" @click="startFavorites"><Icon name="repeat" /><Bi :zh="hasFavoritesInProgress?'继续练习':'练习收藏'" :fr="hasFavoritesInProgress?'Reprendre':'Pratiquer'" small /></button></view>
          <view class="notebook-panel" :class="{'is-preparing':notebookPreparing&&!notebookEntries.length}" :inert="notebookPreparing&&!notebookEntries.length||undefined" :aria-busy="notebookPreparing"><view v-if="!notebookEntries.length&&!notebookPreparing" class="empty-state glass"><view class="empty-icon"><Icon name="notebook" /></view><template v-if="notebookQuery.trim()"><Bi zh="未找到匹配的词" fr="Aucun résultat" /><button hover-class="none" class="button secondary" @click="clearNotebookSearch"><Bi zh="清空搜索" fr="Effacer la recherche" /></button></template><template v-else><Bi zh="这里还没有单词" fr="Aucun mot pour le moment" /><button hover-class="none" class="button secondary" @click="chooseLesson"><Bi zh="选择 Lesson" fr="Choisir une leçon" /></button></template></view>
            <view ref="notebookScroller" v-else class="glass review-word-list" @scroll.passive="moreNotebook" :class="{'compact-review':notebookTab==='review','all-notebook':notebookTab==='all'}"><view v-if="notebookHeadSpace" class="notebook-spacer" :style="{height:notebookHeadSpace+'px',flexShrink:0}"/><template v-for="(entry,index) in notebookVisibleEntries" :key="wordKey(entry.p,entry.w)"><view v-if="notebookTab==='errors'?entry.errorDoneToday&&(index===0||!notebookEntries[index-1].errorDoneToday):notebookTab==='favorites'&&entry.practiceCount>0&&(index===0||notebookEntries[index-1].practiceCount===0)" class="practiced-divider"><Bi :zh="notebookTab==='errors'?'今日已复习':'已专练'" :fr="notebookTab==='errors'?'Révisés aujourd’hui':'Déjà pratiqués'" inline small /></view><view class="review-word-row" :class="{'reviewed-today':notebookTab==='errors'&&entry.errorDoneToday}"><button hover-class="none" class="notebook-entry-main" :data-notebook-key="wordKey(entry.p,entry.w)" role="button" tabindex="0" @keydown.enter.prevent="reviewDetail=entry" @keydown.space.prevent="reviewDetail=entry" @click="reviewDetail=entry"><view class="notebook-word-label"><text lang="fr">{{ entry.w.forms.map(f=>displayForm(entry.w,f)).join(' / ') }}</text><text class="entry-lesson">{{ wordSourceLabel(entry.p,entry.w) }}</text><text v-if="notebookTab==='review'&&entry.studyDate" class="review-start-date">初学 {{ entry.studyDate.replaceAll('-', '.') }}</text></view><view class="review-entry-meta"><text class="pos">{{ cardPartOfSpeech(entry.w) }}</text><Bi v-if="notebookTab==='imported'&&getProgress(data,entry.p,entry.w).notebook!=='practice'" :zh="wordNotebookLabel(entry.p,entry.w).zh" :fr="wordNotebookLabel(entry.p,entry.w).fr" small/><template v-if="notebookTab==='review'"><Bi v-if="(entry.cards||[entry.w]).some(w=>getProgress(data,entry.p,w).pendingLearning)" zh="待巩固" fr="À consolider" small/><Bi v-else :zh="'已学习 '+entry.studyDays+' 天'" :fr="'Jour '+entry.studyDays" small /><Bi :zh="reviewCountdown(entry)" :fr="reviewCountdown(entry,true)" small /></template><template v-if="notebookTab==='errors'"><Bi :zh="'错误 '+entry.errorCount+' 次'" :fr="entry.errorCount+' erreurs'" small /><Bi :zh="'复习 '+entry.practiceCount+' 次'" :fr="entry.practiceCount+' révisions'" small /></template><Bi v-else-if="notebookTab==='favorites'" :zh="'专练 '+entry.practiceCount+' 次'" :fr="entry.practiceCount+' entraînement'+(entry.practiceCount===1?'':'s')" small /></view><Icon name="arrow" /></button><button hover-class="none" :class="['icon-button','favorite',{marked:data.favorites[wordKey(entry.p,entry.w)]}]" v-if="!entry.w.conjugation" @click="favorite(entry.w,entry.p)" :aria-label="data.favorites[wordKey(entry.p,entry.w)]?'取消收藏 / Retirer des favoris':'收藏 / Favoris'"><SuccessIcon name="heart" :active="!!data.favorites[wordKey(entry.p,entry.w)]" :item-key="'word:'+(entry.w.lexiconId||entry.w.id)" /></button><button v-if="['imported'].includes(notebookTab)&&!entry.w.conjugation&&data.importedWords?.[wordKey(entry.p,entry.w)]" hover-class="none" class="icon-button remove-imported" @click="requestRemoveImported(entry)" aria-label="移出导入本 / Retirer des mots importés"><Icon name="trash"/></button></view></template><view v-if="notebookTailSpace" class="notebook-spacer" :style="{height:notebookTailSpace+'px',flexShrink:0}"/><view v-if="notebookEntries.length>notebookLimit" class="notebook-load-sentinel" style="height:1px;flex-shrink:0" aria-hidden="true"/></view>
          </view>
          </view></Transition></view>
        </template>
        <template v-else-if="view==='activity'">
          <view class="page-heading activity-heading"><h1>记录<span>Progrès</span></h1></view>
          <DailyWordProgress :value="shareStats.today" :goal="data.settings.dailyGoal"/>
          <view class="activity-stats">
            <view class="glass stat-card"><strong><CountUp :value="todayCount" /></strong><Bi zh="今日完成词数" fr="mots aujourd’hui" /></view>
            <view class="glass stat-card"><strong><CountUp :value="shareStats.total" /></strong><Bi zh="累计背词" fr="mots appris" /></view>
            <view class="glass stat-card"><strong><CountUp :value="shareStats.days" /></strong><Bi zh="学习天数" fr="jours d’apprentissage" /></view>
          </view>
          <StudyCalendar :activity="dailyActivity" :library="data.library" @word="openWordPreview($event.p,$event.w)" />
        </template>
      </main>
      </Transition>
      </view>
    </view>
    <Transition name="navigation-fade"><nav v-if="!settingsOpen&&activeMode==='vocabulary'&&!['practice','recite','conjugation'].includes(view)" class="mobile-nav glass" :inert="learningAdjustOpen||modeDrawerOpen||!!lessonNoteEditor||undefined" :aria-hidden="learningAdjustOpen||modeDrawerOpen||!!lessonNoteEditor||undefined"><button hover-class="none" v-for="n in navigation" :key="n.id" :class="{active:navActive===n.id}" @click="navigate(n.id)"><Icon :name="n.icon" /><Bi :zh="n.zh" :fr="n.fr" small /><view v-if="n.id==='books'?practiceBadges.review?.pending:n.id==='notebook'&&practiceBadges.errors?.pending" class="practice-badge" aria-label="有待练词 / À pratiquer" /></button></nav></Transition>
    <Transition name="page-fade"><QuickWordImport v-if="quickImportOpen" :inert="reviewDetail?.fromImportSearch||moveDialog?.fromImportSearch||undefined" @preview="openImportSearchPreview" :dictionary-rows="lexiconRows" :destination="quickImportDestination" :initial-search="quickImportSearch" :import-status="wordImportStatus" :busy="busy" @add-word="importSearchWord" :lessons="importDestinations" @destination="quickImportDestination={...quickImportDestination,lessonId:$event}" @new-lesson="newImportLesson" :library="data.library" :data="data" @close="quickImportOpen=false" @import="applyQuickImport"/></Transition>
    <Transition name="page-fade"><AppSettings v-if="settingsOpen" :initial-scope="settingsScope" :data="data" :data-ready="ready" :busy="busy" :notification-permission="notificationPermission" :grammar-settings="grammarSettings" @close="settingsOpen=false" @setting="setSetting" @grammar-setting="setGrammarSetting" @notifications="toggleNotifications" @reminder-time="setReminderTime" @import="openImport" @backup="backup" @restore="restore" @share="shareOpen=true" @notice="notice" @mode="chooseMode" :inert="learningAdjustOpen||undefined" :aria-hidden="learningAdjustOpen||undefined" /></Transition>
    <Transition name="page-fade"><LearningAdjustPage v-if="learningAdjustOpen" :learn-size="preferredGroupSize(data.settings)" :review-size="preferredGroupSize(data.settings,'review')" :daily-goal="data.settings.dailyGoal" :busy="busy" @close="closeLearningAdjust" @change="setSetting" /></Transition>
    <Teleport to="body"><button v-show="(showHomeBar&&!learningAdjustOpen)||modeDrawerOpen" hover-class="none" :class="['mode-switch-button','mode-menu-control',{'drawer-open':modeDrawerOpen}]" @click="modeDrawerOpen=!modeDrawerOpen" :aria-expanded="modeDrawerOpen" aria-controls="mode-drawer" :aria-label="modeDrawerOpen?'关闭目录 / Fermer le menu':'打开目录 / Ouvrir le menu'"><MenuGlyph :open="modeDrawerOpen"/><Bi zh="模式" fr="Modes" small/></button></Teleport>
    <Transition name="mode-drawer">
     <view v-show="modeDrawerOpen" class="mode-drawer-shade" :aria-hidden="!modeDrawerOpen" @click="modeDrawerOpen=false">
      <aside id="mode-drawer" class="mode-drawer" role="dialog" aria-modal="true" aria-label="模式与设置 / Modes et réglages" @click.stop>
       <view class="mode-drawer-heading"><Bi zh="学习模式" fr="Modes d’apprentissage" /></view>
       <button v-for="mode in modes" :key="mode.id" hover-class="none" :class="['mode-choice',{selected:activeMode===mode.id}]" @click="chooseMode(mode.id)"><view class="soft-icon"><Icon :name="mode.icon" /></view><Bi :zh="mode.zh" :fr="mode.fr" /><Icon :name="activeMode===mode.id?'check':'arrow'" /></button>
       <view class="mode-settings-entry"><button hover-class="none" class="mode-choice" @click="openSettings"><view class="soft-icon"><Icon name="settings" /></view><Bi zh="设置" fr="Réglages" /><Icon name="arrow" /></button></view>
      </aside>
     </view>
    </Transition>
    <Transition name="dialog-pop"><view v-if="reviewReminderOpen" class="modal-shade"><view class="modal small-modal review-reminder" role="dialog" aria-modal="true" aria-label="到期复习 / Révision à faire"><view class="soft-icon reminder-icon"><Icon name="clock" /></view><Bi :zh="popupReminderLabel.zh" :fr="popupReminderLabel.fr" /><view class="modal-actions"><button hover-class="none" class="button secondary" :disabled="busy" @click="laterReview"><Bi zh="等一会" fr="Plus tard" /></button><button hover-class="none" class="button primary" :disabled="busy" @click="reviewNow"><Bi zh="立即复习" fr="Réviser maintenant" /></button></view></view></view></Transition><view v-if="toast" class="toast glass" role="status" aria-live="polite">{{ toast }}</view>
    <Transition name="page-fade"><view v-if="help" class="modal-shade page-shade" @click.self="help=null"><view class="modal help-modal" role="dialog" aria-modal="true" aria-label="使用帮助 / Aide"><view class="modal-heading"><button hover-class="none" class="icon-button back-control" @click="help=null" aria-label="返回 / Retour"><Icon name="back" /></button><Bi zh="使用帮助" fr="Aide" /></view><StudyGuide /></view></view></Transition>
    <Transition name="page-fade"><ConjugationDetails v-if="fullPreview&&reviewDetail.tenseEntry" :key="reviewDetail.previewKey||wordKey(reviewDetail.p,reviewDetail.w)" :word="reviewDetail.w" :pkg="reviewDetail.p" :show-continue="!!reviewDetail.practiceDefinition" :continue-disabled="!!definitionPracticePanel?.definitionContinueBlocked" @continue="continueRelatedDefinition" @close="closeWordPreview" @audio="play"/><view v-else-if="fullPreview" :key="reviewDetail.previewKey||wordKey(reviewDetail.p,reviewDetail.w)" class="word-preview" role="region" aria-label="单词释义 / Fiche du mot"><view class="word-preview-content"><view class="practice-top"><button hover-class="none" class="icon-button back-control" @click="closeWordPreview" aria-label="返回 / Retour"><Icon name="back" /></button><view v-if="!reviewDetail.hideSource" class="practice-location preview-location"><view class="preview-lesson-line"><text>{{ reviewDetail.lessonAddition?previewCourse?.lesson.id:reviewDetail.p.dictionary?'词库':reviewDetail.fromImported?(reviewDetail.importedLessonKey?.split(':').at(-1)||reviewDetail.p.lesson.id):reviewDetail.p.lesson.id }}</text></view><text class="muted">{{ reviewDetail.lessonAddition?previewCourse?.book.title:reviewDetail.fromImported?importBookTitle(reviewDetail.importedLessonKey?.split(':')[0]):reviewDetail.p.book.title }}</text></view></view><DefinitionPanel :key="reviewDetail.previewKey||wordKey(reviewDetail.p,reviewDetail.w)" :pkg="reviewDetail.p" :word="reviewDetail.w" :phrase-context="reviewDetail.phraseContext" :hide-source="reviewDetail.hideSource" :source-label="wordSourceLabel(reviewDetail.p,reviewDetail.w)" :favorite="isFavoriteEntry(reviewDetail.p,reviewDetail.w)" :playing="playing" :busy="busy" :known="getProgress(data,reviewDetail.p,reviewDetail.w).notebook==='known'" :show-continue="!!reviewDetail.practiceDefinition" :continue-disabled="!!reviewDetail.practiceDefinition&&!!definitionPracticePanel?.definitionContinueBlocked" @continue="continueRelatedDefinition" :import-destination="previewImportStatus==='original'?null:previewImportDestination" :imported="previewImportStatus==='added'" :import-configurable="previewImportStatus==='expand'" @add-word="importPreviewWord" :allow-remove="!!reviewDetail.lessonAddition" @remove="requestRemoveLessonWord(reviewDetail.lessonAddition.lessonKey,reviewDetail.lessonAddition.wordId)" :practice-disabled="reviewDetail.errorMode&&reviewDetail.errorDoneToday" show-tools @primary-meaning="choosePrimaryMeaning" @favorite="favorite($event,reviewDetail.p)" @audio="play" @known="markPreviewKnown" @practice="practiceDetail" @move="openMoveDialog" /></view></view></Transition>
    <Transition name="dialog-pop"><view v-if="practiceChoice" class="modal-shade confirm-shade" @click.self="practiceChoice=null"><view class="modal small-modal" role="dialog" aria-modal="true" aria-label="选择专练 / Choisir un entraînement"><view class="modal-heading"><button class="icon-button back-control" hover-class="none" @click="practiceChoice=null" aria-label="返回 / Retour"><Icon name="back"/></button><Bi zh="选择专练" fr="Choisir un entraînement"/></view><text class="move-word">{{ lemmaFor(practiceChoice.w) }}</text><button class="setting-action" hover-class="none" :disabled="busy" @click="chooseWordPractice"><Icon name="book"/><Bi zh="原形" fr="Infinitif"/><Icon name="arrow"/></button><template v-for="tense in TENSES" :key="tense.id"><button v-if="Object.keys(conjugations(lemmaFor(practiceChoice.w),tense.id)).length" class="setting-action" hover-class="none" :disabled="busy" @click="chooseTensePractice(tense.id)"><Icon name="grammar"/><Bi :zh="tense.id" :fr="tense.fr"/><Icon name="arrow"/></button></template></view></view></Transition>
    <Transition name="page-fade"><view v-if="moveDialog" class="modal-shade page-shade" @click.self="returnToDefinition"><view class="modal small-modal word-move-panel" role="dialog" aria-modal="true"><view class="modal-heading"><button hover-class="none" class="icon-button back-control" @click="returnToDefinition" aria-label="返回释义 / Retour à la fiche"><Icon name="back" /></button><Bi zh="调整词本" fr="Changer de carnet" /></view><text class="move-word">{{ lemmaFor(moveDialog.w)||moveDialog.w.forms[0].text }}</text>
      <NotebookSelection :word="moveDialog.w" v-model="moveSelection" :disabled="busy"/>
      <button hover-class="none" class="setting-action" :disabled="busy||!moveSelectionState.selected" @click="requestMove('favorite')"><SuccessIcon name="heart" :active="moveSelectionState.favorite" :item-key="'adjust:'+(moveDialog.w.lexiconId||moveDialog.w.id)"/><Bi :zh="moveSelectionState.favorite?'取消收藏':'收藏'" fr="Favoris"/><Icon :name="moveSelectionState.favorite?'check':'plus'"/></button>
      <button v-for="target in wordMoveChoices" :key="target.id" hover-class="none" class="setting-action" :disabled="busy||!moveSelectionState.selected" @click="requestMove(target.id)"><Icon :name="target.icon"/><Bi :zh="target.zh" :fr="target.fr"/><Icon name="arrow"/></button>
      <KnownAction :disabled="busy||!moveSelectionState.selected" :known="moveSelectionState.allKnown" @confirm="requestMove('known',$event)"/>
    </view></view></Transition>
    <NotebookDrag/>
    <Transition name="dialog-pop">
      <view v-if="lessonNoteEditor" class="modal-shade confirm-shade" @click.self="closeImportedLessonNote">
        <view class="modal small-modal lesson-note-modal" role="dialog" aria-modal="true" aria-label="课次备注 / Note de leçon">
          <Bi :zh="lessonNoteEditor.id+' 备注'" :fr="'Note · '+lessonNoteEditor.id" />
          <textarea v-model="lessonNoteEditor.text" class="lesson-note-input" :maxlength="IMPORTED_LESSON_NOTE_LIMIT" :adjust-position="false" :disabled="busy" aria-label="备注 / Note"/>
          <view class="modal-actions"><button class="button secondary" hover-class="none" :disabled="busy" @click="closeImportedLessonNote"><Bi zh="取消" fr="Annuler"/></button><button class="button primary" hover-class="none" :disabled="busy" @click="saveImportedLessonNote"><Bi zh="保存" fr="Enregistrer"/></button></view>
        </view>
      </view>
    </Transition>
    <Transition name="dialog-pop"><view v-if="confirmation" class="modal-shade confirm-shade" @click.self="cancelConfirmation"><view class="modal small-modal" role="dialog" aria-modal="true"><Bi :zh="confirmation.zh" :fr="confirmation.fr" /><text v-if="confirmation.detail" class="confirmation-detail">{{ confirmation.detail }}</text><ConjugationOptions v-if="confirmation.importTenses" v-model="singleImportPlan" :available="confirmation.importTenses" :existing="confirmation.existingTenses"/><view class="modal-actions"><button hover-class="none" class="button secondary" @click="cancelConfirmation"><Bi zh="取消" fr="Annuler" /></button><button hover-class="none" class="button primary" :disabled="busy" @click="confirm"><Bi zh="确认" fr="Confirmer" /></button></view></view></view></Transition>
    <Transition name="page-fade"><view v-if="importOpen" class="modal-shade page-shade" @click.self="!busy&&(importOpen=false)"><view class="modal import-modal" role="dialog" aria-modal="true" aria-label="导入课次 / Importer une leçon"><view class="modal-heading"><button hover-class="none" class="icon-button back-control" :disabled="busy" @click="importOpen=false;importPreview=null" aria-label="返回 / Retour"><Icon name="back" /></button><Bi zh="导入课次" fr="Importer une leçon" /></view><template v-if="!importPreview"><Bi zh="选择词表和录音 ZIP，导入指定课次。" fr="Choisissez le tableau et le ZIP audio de la leçon." small /><button hover-class="none" class="text-button import-guide-link" @click="openImportGuide"><Icon name="info" /><Bi zh="导入教程" fr="Guide d’importation" inline /></button><view class="import-book-label"><Icon name="book" /><text>Inspire 1</text></view><view class="import-fields"><label><Bi zh="课次编号" fr="Numéro" small /><input :adjust-position="false" v-model="importMeta.id" placeholder="L01" /></label><label><Bi zh="课次名称" fr="Titre" small /><input :adjust-position="false" v-model="importMeta.title" placeholder="Leçon 1" /></label><label><Bi zh="排序" fr="Ordre" small /><input :adjust-position="false" v-model="importMeta.order" type="number" /></label><label><Bi zh="内容版本" fr="Version" small /><input :adjust-position="false" v-model="importMeta.version" type="number" /></label></view><button hover-class="none" class="import-drop" :disabled="busy" @click="selectImport"><view class="soft-icon"><Icon :name="busy?'clock':'upload'" /></view><Bi :zh="busy?'正在检查文件…':'选择文件并预览'" :fr="busy?'Vérification…':'Choisir les fichiers'" /><text class="muted">ZIP · XLSX · JSON / ≤ 200 MB</text></button></template><template v-else><view class="import-preview-title"><text>{{ importPreview.pkg.lesson.id }}</text><h2>{{ importPreview.pkg.lesson.title }}</h2></view><view class="import-counts"><view><strong>{{ importPreview.stats.words }}</strong><Bi zh="词条" fr="mots" small /></view><view><strong>{{ importPreview.stats.forms }}</strong><Bi zh="形式" fr="formes" small /></view><view><strong>{{ importPreview.stats.audio }}</strong><Bi zh="录音" fr="audios" small /></view></view><button hover-class="none" v-if="importPreview.pkg.words.some(w=>w.audioNumber)" class="text-button audio-list-download" @click="downloadAudioNames"><Icon name="download" /><Bi zh="下载录音命名清单" fr="Liste des fichiers audio" inline /></button><view v-if="importPreview.warnings.length" class="import-warnings"><Bi :zh="`${importPreview.warnings.length} 项资料待补`" fr="Contenus à compléter" /><text v-for="warning in importPreview.warnings.slice(0,5)" :key="warning">{{ warning }}</text><text v-if="importPreview.warnings.length>5">…</text></view><ConjugationOptions v-if="importPreview.pkg.words.some(isVerb)" v-model="importConjugationPlan"/><view class="modal-actions"><button hover-class="none" class="button secondary" @click="importPreview=null"><Bi zh="重新选择" fr="Changer de fichier" /></button><button hover-class="none" class="button primary" :disabled="busy" @click="applyImport"><Bi zh="确认导入" fr="Importer" /><Icon name="check" /></button></view></template></view></view></Transition>
    <Transition name="page-fade"><SharePanel v-if="shareOpen" :stats="shareStats" @close="shareOpen=false" @notice="notice" /></Transition>
  </view>
</template>

<script setup>
import {reviewStrategies} from '../../domain/review-plan.js';
import CountUp from '../../components/CountUp.vue';
import DailyWordProgress from '../../components/DailyWordProgress.vue';
import WordSearchField from '../../components/WordSearchField.vue';
import NotebookDrag from '../../components/NotebookDrag.vue';
import {rememberFadeBounds,retireFadePane} from '../../platform/page-motion.js';
import {installNotebookHold} from '../../platform/notebook-hold.js';
import {finishCollection} from '../../platform/collection-feedback.js';
import {mergeVocabularyContent,mergeVocabularyDictionary} from '../../domain/vocabulary-merge.js';
import {applyDictionaryReadings} from '../../domain/word-readings.js';
import {notebookSearch} from '../../domain/notebook-search.js';
import {relatedWordSenses,relatedSynonyms,relatedPhraseWords,baseWordEntry,relatedWordFamily} from '../../domain/related-word-senses.js';
import {uniqueVocabularyEntries,uniqueVocabularyWords,logicalVocabularyKey,vocabularyIdentity} from '../../domain/vocabulary-identity.js';
import {shareVocabularyProgress,vocabularyFavoriteKeys} from '../../domain/vocabulary-progress.js';
import {yieldToUI,runCooperatively} from '../../platform/ui-work.js';
import {readJSON} from '../../platform/read-json.js';
import {groupSize,preferredGroupSize} from '../../domain/group-size.js';
import {notebookWindowRange} from '../../platform/notebook-window.js';
import {progressSnapshot,progressNeedsMaintenance} from '../../platform/progress-snapshot.js';
import {applyColorTheme,colorThemeId} from '../../platform/color-theme.js';
import SuccessIcon from '../../components/SuccessIcon.vue';
import MenuGlyph from '../../components/MenuGlyph.vue';
import SpringToggle from '../../components/SpringToggle.vue';
import { ref, computed, reactive, onMounted, watch, onUnmounted, toRaw, provide, nextTick, shallowRef } from 'vue';
import ConjugationPractice from '../../components/ConjugationPractice.vue';
import ConjugationOptions from '../../components/ConjugationOptions.vue';
import NotebookSelection from '../../components/NotebookSelection.vue';
import {defaultNotebookSelection,notebookSelectionStatus,applyNotebookSelection} from '../../domain/notebook-adjustment.js';
import {ensureConjugationCards,prepareConjugationAudio,isVocabularyWord,isConjugationVerb as isVerb,defaultPlan,sourceVerbEntries,hasFocusedVerbPractice,conjugationPackages,conjugationUnits,TENSES,conjugations,lemmaFor,normalizePlan} from '../../conjugation/catalog.js';
import {tenseStatus,moveTense,favoriteTense,tenseCards,tenseNotebookEntries} from '../../conjugation/tense-actions.js';
import {startConjugationSession,startWordConjugationPractice,pendingConjugations,answerConjugation,advanceConjugationUI,hintConjugation,conjugationOriginal} from '../../conjugation/sessions.js';
import PracticePanel from '../../components/PracticePanel.vue';
import PracticeSettings from '../../components/PracticeSettings.vue';
import QuickWordImport from '../../components/QuickWordImport.vue';
import {createImportedLesson,IMPORTED_LESSON_NOTE_LIMIT,setImportedLessonNote,importBookTitle,addImportedEntries,removeImportedEntry,addLessonWords,removeLessonWord,importedEntries,activeImportedSession,waitingImportedSession,ensureImportedLessons,importedLessons,isCompletedImportedLesson,importedUnitScope,resetImportedLesson,dictionaryNotebookEntrySteps,practiceOptionEntry,resolveDictionaryEntry,importedLessonIds,importedWordResults,setWordPrimaryMeaning,importTenses} from '../../domain/quick-import.js';
import OralMode from '../../components/OralMode.vue';
import GrammarMode from '../../components/GrammarMode.vue';
import AppSettings from '../../components/AppSettings.vue';
import LearningAdjustPage from '../../components/LearningAdjustPage.vue';
import KnownAction from '../../components/KnownAction.vue';
import {applyRequestedCourseWords} from '../../domain/curriculum-additions.js';
import {readGrammarSettings,saveGrammarSettings} from '../../grammar/settings.js';
import HomeDashboard from '../../components/HomeDashboard.vue';
import BookPicker from '../../components/BookPicker.vue';
import {prepareExampleTranslations} from '../../domain/example-translations.js';
import {applyFosContent,applyFosDictionary,repairFosCollisions} from '../../domain/fos-content.js';
import {applyTextbookContent,isTextbook} from '../../domain/curriculum.js';
import {applyMeaningCorrections,selectedExample,primaryMeaning} from '../../domain/meanings.js';
import {rememberHomeSelection,rememberedLesson} from '../../domain/home-selection.js';
import LessonPicker from '../../components/LessonPicker.vue';
import RecitationPanel from '../../components/RecitationPanel.vue';
import {setFeedbackSounds} from '../../platform/feedback-sounds.js';
import {masterSoundEnabled,setMasterSound} from '../../../oral-assistant/web/master-audio.js';
import ConjugationDetails from '../../components/ConjugationDetails.vue';
import {applyExampleAudioCorrections} from '../../domain/example-audio-corrections.js';
import {applyCourseEntrySplits} from '../../domain/course-entry-splits.js';
import DefinitionPanel from '../../components/DefinitionPanel.vue';
import StudyGuide from '../../components/StudyGuide.vue';
import appManifest from '../../manifest.json';
import appIcon from '../../static/app-icon.svg';
import {accessibleButtons} from '../../platform/accessibility.js';
import Bi from '../../components/Bi.vue'; import Icon from '../../components/Icon.vue'; import SharePanel from '../../components/SharePanel.vue';
import { initialState, clone, day, addDays, packageKey, wordKey, getProgress, studyPeriod, reviewDaysLeft, reviewAcquiredEntries, lessonStats, recordLessonCompletions, sessionKey, removeDemoLessons, migrateSessions, startSession, continueRound, canRegroupLearning, regroupLearning, newWordIdsForDay, revealHint, retryAfterHint, markWordKnown, submitAnswer, advance, moveWord, resetLessonProgress, reviewPackage, wordContext, MIXED_REVIEW_KEY, MIXED_ERRORS_KEY, MIXED_FAVORITES_KEY, startMixedReview, refreshReviewQueues, startErrorPractice, startFavoritePractice, sessionProgress, dedicatedPracticeState, errorPracticeState, errorPracticeEligible, installLesson,setPracticeDictionaryAsync,reconcileLearningProgress,lessonWithAdditions,needsVocabularyLearning } from '../../domain/learning.js';
import { dueLessons, shouldRemind, shouldNotifyReview, snoozeReminder, markReminderShown, syncPracticeBadges, acknowledgePractice, reminderCounts, popupCounts, notificationCounts, markNotificationSent } from '../../domain/reminders.js';
import { allowNotifications, supportsStudyReminders, notificationPermission as getNotificationPermission, notifyReview, openNotificationSettings } from '../../platform/notifications.js';
import {nativeHost,syncNativeReview} from '../../platform/native.js';
import StudyCalendar from '../../components/StudyCalendar.vue';
import {makeWordSourceLookup} from '../../domain/word-source.js';
import { displayForm,cardPartOfSpeech, spellingParts } from '../../domain/word-display.js';
import { notebookDocument,notebookMime } from '../../domain/notebook-document.js';
import { createRepository } from '../../platform/repository.js';
import {prepareBundledContent} from '../../domain/bundled-content.js';
import { parseImport, numberedAudioName, simpleAudioName } from '../../domain/importer.js';
import { chooseFile, download, exportBackup, readBackup, playAudio, stopAudio } from '../../platform/files.js';
import {restoreBrowserBackup,flushOralRecords} from '../../platform/records-backup.js';
const lessonNoteEditor=ref(null);
const quickImportDestination=ref({bookId:'imported',lessonId:''}),quickImportOpen=ref(false),quickImportSearch=ref(false),importedReciting=shallowRef(null),importedOrigin=ref('books'),recitationOrigin=ref('books');
const importedRecitePackage=computed(()=>{
 const recitation=importedReciting.value;
 return recitation&&importedCourses.value.find(course=>packageKey(course)===recitation.lessonKey)||null;
});
const repo=createRepository(),data=ref(initialState([])),ready=ref(false),fatal=ref(''),busy=ref(false),view=ref('books'),selectedKey=ref(''),selectedSessionKey=ref(''),search=ref(''),playing=ref(''),toast=ref(''),help=ref(null),shareOpen=ref(false),moveDialog=ref(null),confirmation=ref(null),importOpen=ref(false),importPreview=ref(null),notebookTab=ref('all'),reviewReminderOpen=ref(false),popupReminderCounts=ref({review:0,errors:0}),practiceChoice=ref(null),reviewDetail=ref(null),clockNow=ref(Date.now()),notificationPermission=ref(getNotificationPermission());let toastTimer;
const popupReminderLabel=computed(()=>{
 const {review,errors}=popupReminderCounts.value;
 return {zh:[review>0?`复习 ${review} 词`:'',errors>0?`错题 ${errors} 词`:''].filter(Boolean).join(' · '),fr:[review>0?`Révision ${review}`:'',errors>0?`Erreurs ${errors}`:''].filter(Boolean).join(' · ')};
});
const activeMode=ref(['oral','grammar'].includes(localStorage.getItem('qihang-app-mode-v2'))?localStorage.getItem('qihang-app-mode-v2'):'vocabulary'),modeDrawerOpen=ref(false);
const settingsOpen=ref(false),settingsScope=ref('general'),learningAdjustOpen=ref(false),grammarSettings=ref(readGrammarSettings()),grammarMode=ref(null);
const modes=[{id:'vocabulary',icon:'book',zh:'词汇学习',fr:'Vocabulaire'},{id:'oral',icon:'microphone',zh:'口语练习',fr:'Expression orale · DELF A1–B2'},{id:'grammar',icon:'grammar',zh:'语法练习',fr:'Grammaire · Inspire 1'}];
function chooseMode(mode){if(!modes.some(item=>item.id===mode))return;stopAudio();settingsOpen.value=false;learningAdjustOpen.value=false;modeDrawerOpen.value=false;help.value=null;reviewDetail.value=null;shareOpen.value=false;reviewReminderOpen.value=false;activeMode.value=mode;localStorage.setItem('qihang-app-mode-v2',mode);}
let learningAdjustTrigger;
function openLearningAdjust(){if(busy.value)return;learningAdjustTrigger=document.activeElement;stopAudio();learningAdjustOpen.value=true;reviewReminderOpen.value=false;modeDrawerOpen.value=false;}
function closeLearningAdjust(){learningAdjustOpen.value=false;nextTick(()=>{if(learningAdjustTrigger?.isConnected)learningAdjustTrigger.focus?.({preventScroll:true});learningAdjustTrigger=null;});}
function openSettings(){stopAudio();settingsScope.value=activeMode.value;learningAdjustOpen.value=false;modeDrawerOpen.value=false;reviewReminderOpen.value=false;settingsOpen.value=true;}
function setGrammarSetting(key,value){try{grammarSettings.value=saveGrammarSettings({...grammarSettings.value,[key]:value});}catch{notice('设置未保存，请检查存储空间 / Réglages non enregistrés.');}}
const practicePanel=ref(null),conjugationPanel=ref(null),selectedBookId=ref(''),practiceReturnView=ref('books'),previewLessonKey=ref('');
const mainFadeStage=ref(null);
const mainPaneKey=computed(()=>{
 if(activeMode.value!=='vocabulary')return activeMode.value;
 if(view.value==='lesson')return 'lesson:'+previewLessonKey.value;
 return ['recite','practice'].includes(view.value)?view.value+':'+selectedKey.value:view.value;
});
watch(mainPaneKey,()=>{
 const stage=mainFadeStage.value?.$el||mainFadeStage.value;
 rememberFadeBounds(stage?.querySelector('main:not([inert])'));
},{flush:'sync'});

const selectedBookTitle=computed(()=>['imported'].includes(selectedBookId.value)?importBookTitle(selectedBookId.value):selectedBookId.value==='fos1'?'FOS 1':selectedBookId.value?`Inspire ${selectedBookId.value.slice(-1)}`:'');
watch(()=>data.value.settings.masterSound!==false,value=>{setMasterSound(value);if(!value)stopPlaying();},{immediate:true,flush:'sync'});
watch(()=>data.value.settings.masterSound!==false&&data.value.settings.sounds!==false,setFeedbackSounds,{immediate:true,flush:'sync'});
watch(()=>ready.value?colorThemeId(data.value.settings.colorTheme):null,value=>{if(value!==null)applyColorTheme(value);});
provide('conjugationActions',{
 busy,selectionStatus,adjust:async(entry,selection,target)=>!!await adjustSelectedEntries(entry,selection,target),
 openOriginal({p,w},practiceDefinition=false){stopPlaying();openWordPreview(p,w,{practiceDefinition});},
 original(word,pkg){return tenseEntry(data.value,word,pkg)||(!word?.conjugation?{p:pkg,w:word}:null);},
 status(word,pkg,tense){const e=tenseEntry(data.value,word,pkg);return e?tenseStatus(data.value,e,tense):{known:false,favorite:false};},
 async move(word,pkg,tense,target){if(target==='known'&&!await new Promise(resolve=>requestKnown(lemmaFor(word)+' · '+tense,()=>resolve(true),()=>resolve(false))))return false;if(await commitImportedWords(d=>moveTense(d,tenseEntry(d,word,pkg,true),tense,target))){if(data.value.conjugationSessions?.[conjugationKey.value]?.retired&&view.value==='conjugation')closeConjugationPractice();return true;}return false;},
 async favorite(word,pkg,tense){
  const state=toRaw(data.value),entry=tenseEntry(state,word,pkg),cards=entry?tenseCards(state,entry,tense):[];
  if(cards.length){
   const keys=new Set(cards.flatMap(card=>[...vocabularyFavoriteKeys(state,card)]));
   return saveFavoriteKeys(keys,!cards.every(({p,w})=>state.favorites[wordKey(p,w)]));
  }
  return commitImportedWords(d=>favoriteTense(d,tenseEntry(d,word,pkg,true),tense));
 },
 async practice(word,pkg,tense){const from=learningEntryView();let key;if(await commit(d=>key=startWordConjugationPractice(d,tenseEntry(d,word,pkg,true),tense))){stopPlaying();reviewDetail.value=null;conjugationKey.value=key;conjugationReturn.value=from;view.value='conjugation';return true;}return false;}
});
function tenseEntry(d,word,pkg,create=false){
 if(pkg?.dictionary){const found=d.library.flatMap(p=>p.words.map(w=>({p,w}))).find(e=>e.w.lexiconId===word.lexiconId);if(found)return found;if(!create)return null;return resolveDictionaryEntry(d,{p:pkg,w:word,dictionaryRow:lexiconRows.value.find(r=>r.id===word.lexiconId)||sourceVerbEntries().find(r=>r.id===word.lexiconId)});}
 if(pkg){const e=wordContext(d,pkg,word),p=d.library.find(p=>packageKey(p)===packageKey(e.p)),w=p?.words.find(w=>w.id===(e.w.conjugation?.baseWordId||e.w.id));if(w)return {p,w};}
 const fromExercise=conjugationOriginal(d,d.conjugationSessions?.[conjugationKey.value],lemmaFor(word),word?.conjugation?.tense);
 if(fromExercise)return fromExercise;
 if(create)throw Error('找不到词条 / Mot introuvable.');return null;
}
const notebookDrag=shallowRef(null);
provide('notebookDrag',notebookDrag);
let notebookDragTimer,dragFrame,dragPoint;
function clearDragFrame(){
 cancelAnimationFrame(dragFrame);dragFrame=0;dragPoint=null;
}
function paintDrag(){
 dragFrame=0;
 const drag=notebookDrag.value,point=dragPoint;
 if(!point||drag?.phase!=='dragging')return;
 const hoverTarget=notebookDropTarget(drag,point);
 notebookDrag.value={...drag,x:point.x,y:point.y,ready:!!hoverTarget,hoverTarget};
}
function notebookDropTarget(drag,point){const reached=drag.startY-point.y>=70&&Math.hypot(point.x-drag.targetX,point.y-drag.targetY)<=44;return reached?(drag.notebook==='known'?'review':'known'):null;}
function openNotebookDrag(point){
 if(point.phase==='start'){
  if(busy.value||confirmation.value)return false;clearTimeout(notebookDragTimer);
  let entry=view.value==='notebook'?notebookEntries.value.find(e=>wordKey(e.p,e.w)===point.key):null;
  if(!entry&&currentPackage.value){const p=currentPackage.value,w=p.words.find(w=>wordKey(p,w)===point.key)||conjugationUnits(data.value,p,{lessonOnly:true}).map(u=>u.w).find(w=>wordKey(p,w)===point.key);if(w)entry={p,w,tenseEntry:!!w.conjugation};}
  if(!entry)return false;
  notebookDrag.value={...point,entry,phase:'dragging',startY:point.y,targetX:Math.max(56,Math.min(window.innerWidth-56,point.x)),targetY:Math.max(62,point.y-110),notebook:entry.notebook||(entry.w.conjugation?(tenseStatus(data.value,entry,entry.w.conjugation.tense).known?'known':'practice'):getProgress(data.value,entry.p,entry.w).notebook),ready:false,label:entry.w.conjugation?entry.w.conjugation.lemma+' · '+entry.w.conjugation.tense:entry.w.forms.map(f=>displayForm(entry.w,f)).join(' / ')};return true;
 }
 const drag=notebookDrag.value;if(!drag||drag.phase!=='dragging')return;
 if(point.phase==='move'){dragPoint=point;if(!dragFrame)dragFrame=requestAnimationFrame(paintDrag);return;}
 clearDragFrame();
 const target=point.phase==='end'?notebookDropTarget(drag,point):null;
 if(target){
  notebookDrag.value={...drag,hoverTarget:target,ready:true,phase:'accepted',x:drag.targetX,y:drag.targetY};
  const {entry}=drag;const save=entry.p.dictionary||entry.w.conjugation?commitImportedWords:commitProgress;
  save(d=>{if(entry.w.conjugation)moveTense(d,entry,entry.w.conjugation.tense,target);else{const resolved=resolveDictionaryEntry(d,entry);if(target==='known')markWordKnown(d,resolved.p,resolved.w);else moveWord(d,resolved.p,resolved.w,target);}}).then(ok=>{if(ok&&target==='known')finishCollection();if(!ok&&notebookDrag.value)notebookDrag.value={...drag,phase:'returning',x:drag.rect.left+drag.rect.width/2,y:drag.rect.top+drag.rect.height/2};});
 }else notebookDrag.value={...drag,phase:'returning',x:drag.rect.left+drag.rect.width/2,y:drag.rect.top+drag.rect.height/2};
 notebookDragTimer=setTimeout(()=>notebookDrag.value=null,target?560:280);
}
const fullPreview=computed(()=>!!reviewDetail.value);
const previewImportDestination=computed(()=>reviewDetail.value?.importDestination||
 (view.value==='notebook'&&notebookTab.value==='imported'?{bookId:'imported',lessonId:''}:null));
const previewImportStatus=computed(()=>wordImportStatus(reviewDetail.value,previewImportDestination.value));
const previewCourse=computed(()=>{const e=reviewDetail.value;if(!e||e.p.dictionary)return null;if(e.lessonAddition)return inspireLessons.value.find(p=>packageKey(p)===e.lessonAddition.lessonKey)||null;if(e.importedLessonKey)return importedCourses.value.find(p=>packageKey(p)===e.importedLessonKey)||null;if(e.fromImported||e.p.book.id==='personal')return importedCourses.value.find(p=>p.words.some(w=>wordKey(p,w)===wordKey(e.p,e.w)))||null;return e.p;});
const conjugationKey=ref(''),conjugationReturn=ref('books'),importConjugationPlan=ref({infinitive:true,tenses:[]});
const activeConjugation=computed(()=>data.value.conjugationSessions?.[conjugationKey.value]);
const pendingLessonConjugations=computed(()=>!!currentPackage.value&&pendingConjugations(data.value,currentPackage.value).length>0);
const importMeta=reactive({id:'L01',title:'Leçon 1',order:1,version:1});
const navigation=[{id:'books',icon:'grid',zh:'首页',fr:'Accueil'},{id:'notebook',icon:'notebook',zh:'词本',fr:'Carnets'},{id:'activity',icon:'chart',zh:'记录',fr:'Progrès'}];
const moveTargets=[{id:'practice',zh:'待学',fr:'À apprendre'},{id:'review',zh:'复习本',fr:'À réviser'},{id:'known',zh:'已会本',fr:'Acquis'}];
const moveSelection=ref({infinitive:true,tenses:[]});
const moveSelectionState=computed(()=>moveDialog.value?selectionStatus(moveDialog.value,moveSelection.value):{selected:0,imported:false,favorite:false});
const wordMoveChoices=computed(()=>[moveSelectionState.value.removeLearned,{id:'review',zh:'复习本',fr:'À réviser',icon:'repeat'},{id:'imported',zh:moveSelectionState.value.imported?'移出导入本':'加入导入本',fr:moveSelectionState.value.imported?'Retirer des mots importés':'Ajouter aux mots importés',icon:moveSelectionState.value.imported?'trash':'plus'}].filter(Boolean));
function wordNotebookLabel(p,w){return moveTargets.find(target=>target.id===getProgress(data.value,p,w).notebook)||moveTargets[0];}
// Progress commits retain the library. Build course indexes only when its content changes.
const courseLibrary=computed(()=>toRaw(data.value.library));
const sourceLookup=computed(()=>makeWordSourceLookup({library:courseLibrary.value}));
const wordSourceLabel=(p,w)=>sourceLookup.value(p,w,data.value);
const notebookTabs=[{id:'all',zh:'全部本',fr:'Tous'},...moveTargets.slice(1),{id:'imported',zh:'导入本',fr:'Importés'},{id:'favorites',zh:'收藏',fr:'Favoris'},{id:'errors',zh:'错题',fr:'Erreurs'}];
const dateLabel=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short'}).format(new Date());
const oralHome=ref(true),grammarHome=ref(true);
const showHomeBar=computed(()=>!settingsOpen.value&&!quickImportOpen.value&&!reviewDetail.value&&((activeMode.value==='vocabulary'&&view.value==='books')||activeMode.value==='oral'&&oralHome.value||activeMode.value==='grammar'&&grammarHome.value));
const studyView=computed(()=>['manuals','lessons','lesson','recite','practice','conjugation'].includes(view.value));
const inspireLessons=computed(()=>data.value.library.filter(p=>isTextbook(p.book.id)).map(p=>lessonWithAdditions(data.value,p)).sort((a,b)=>a.book.id.localeCompare(b.book.id)||a.lesson.order-b.lesson.order));
const bookLessonCounts=computed(()=>inspireLessons.value.reduce((counts,p)=>{counts[p.book.id]=(counts[p.book.id]||0)+1;return counts;},{}));
const importedCourses=computed(()=>importedLessons(toRaw(data.value)));
const importDestinations=computed(()=>importedCourses.value.filter(p=>p.book.id===quickImportDestination.value.bookId&&!isCompletedImportedLesson(data.value,p.lesson.id)));
const lessons=computed(()=>[...inspireLessons.value,...importedCourses.value]);
const selectedLessons=computed(()=>lessons.value.filter(p=>p.book.id===selectedBookId.value));
const mixedReview=computed(()=>reviewPackage({library:courseLibrary.value}));
const currentPackage=computed(()=>{
 if(view.value==='recite'&&importedReciting.value)return importedRecitePackage.value;
 const practiceKey=view.value==='practice'?currentSession.value?.lessonKey:null;
 if(practiceKey==='review:all')return mixedReview.value;
 const key=practiceKey||(view.value==='lesson'?previewLessonKey.value:selectedKey.value);
 const courses=key?.startsWith('imported:')?importedCourses.value:inspireLessons.value;
 return courses.find(p=>packageKey(p)===key)||(practiceKey?data.value.library.find(p=>packageKey(p)===key):null);
});
const currentImportedCourse=computed(()=>importedCourses.value.find(p=>packageKey(p)===(view.value==='practice'?currentSession.value?.importedLessonKey:selectedKey.value)));
const currentStats=computed(()=>{const p=currentSession.value?.importedPractice&&view.value==='practice'?currentImportedCourse.value:currentPackage.value;return p?lessonStats(data.value,p):null;});
const lastPractice=computed(()=>{const conjKey=data.value.lastConjugationKey,conj=data.value.conjugationSessions?.[conjKey],normal=data.value.sessions[data.value.lastPractice?.sessionKey];if(conj&&(!conj.done||conj.answerReview)&&!conj.retired&&(conj.updatedAt||0)>(normal?.updatedAt||0))return {conjugationKey:conjKey,label:'变位练习 · Conjugaison'};const last=data.value.lastPractice;if(!last)return null;const mixed=last.lessonKey==='review:all',p=mixed?mixedReview.value:data.value.library.find(p=>packageKey(p)===last.lessonKey),session=data.value.sessions[last.sessionKey];return p&&session?{p,session,label:session.dictionaryPractice?'单词专练 · Pratique':session.importedPractice?importBookTitle(session.importedLessonKey?.split(':')[0]||'imported').split(' · ')[0]+' · '+(session.importedLessonKey?.split(':').at(-1)||'Lesson'):mixed?(session.importedPractice?'导入本 · Mots importés':session.mode==='errors'?'错题专练 · Correction':session.mode==='favorites'?'收藏专练 · Favoris':'复习 · Révision'):p.book.title+' · '+p.lesson.id}:null;});
const currentSession=computed(()=>data.value.sessions[selectedSessionKey.value||selectedKey.value]);
const overallProgress=computed(()=>{const run=currentSession.value,course=run?.importedPractice?currentImportedCourse.value:currentPackage.value;return sessionProgress(data.value,course,run?.importedPractice&&!run.importedRelearning?{...run,mode:'learn'}:run,currentDate.value);});
const practiceSubtitle=computed(()=>{
 const session=currentSession.value;
 if(!session||session.mode==='review')return '';
 if(session.mode==='errors')return '错题专练 · Correction';
 if(session.mode==='favorites')return '收藏专练 · Entraînement';
 if(session.mode==='direct'&&!session.importedPractice)return '单词专练 · Pratique';
 return (session.question||session.feedback?.question)?.kind==='spell'?'':'学习 · Apprentissage';
});
const knownPresentation=shallowRef(null),presentedSession=computed(()=>knownPresentation.value||currentSession.value);
const activeWord=computed(()=>currentPackage.value?.words.find(w=>w.id===(presentedSession.value?.question?.wordId||presentedSession.value?.feedback?.wordId)));
const activeForm=computed(()=>activeWord.value?.forms.find(f=>f.id===(presentedSession.value?.question?.formId||presentedSession.value?.feedback?.formId)));
const answerQuestion=computed(()=>presentedSession.value?.question||presentedSession.value?.feedback?.question);
const activePracticeFavoriteKey=computed(()=>activeWord.value&&currentPackage.value?wordKey(currentPackage.value,activeWord.value):'');
const activePracticeFavorite=computed(()=>!!data.value.favorites[activePracticeFavoriteKey.value]);
const favoriteRevision=ref(0),pendingDictionaryFavorite=ref('');
const pendingFavoriteWrites=new Map();
let favoriteWrite;
function saveFavoriteKeys(keys,active){
 if(busy.value||!keys.size)return false;
 const state=data.value,request={};
 for(const key of keys){
  const pending=pendingFavoriteWrites.get(key)||{saved:!!state.favorites[key]};
  pending.latest=request;
  pendingFavoriteWrites.set(key,pending);
  if(active)state.favorites[key]=true;else delete state.favorites[key];
 }
 favoriteRevision.value++;
 const write=Promise.resolve(favoriteWrite).then(async()=>{
  await paintFeedback();
  const current=[...keys].filter(key=>pendingFavoriteWrites.get(key)?.latest===request);
  if(current.length){
   await repo.setFavorites(current,active);
   for(const key of current)pendingFavoriteWrites.get(key).saved=active;
  }
  return true;
 }).catch(error=>{
  if(data.value===state){
   for(const key of keys){
    const pending=pendingFavoriteWrites.get(key);
    if(pending?.latest!==request)continue;
    if(pending.saved)state.favorites[key]=true;else delete state.favorites[key];
   }
   favoriteRevision.value++;
  }
  notice(error.message);
  return false;
 }).finally(()=>{
  for(const key of keys)if(pendingFavoriteWrites.get(key)?.latest===request)pendingFavoriteWrites.delete(key);
  if(favoriteWrite===write)favoriteWrite=null;
 });
 favoriteWrite=write;
 return write;
}
function togglePracticeFavorite(){
 if(activeWord.value&&currentPackage.value)return favorite(activeWord.value,currentPackage.value);
}
const activeSourcePackage=computed(()=>currentSession.value?.importedPractice&&currentImportedCourse.value?currentImportedCourse.value:activeWord.value?wordContext(data.value,currentPackage.value,activeWord.value).p:currentPackage.value);
const currentDate=computed(()=>day(new Date(clockNow.value)));
const newKnownEntries=computed(()=>view.value==='practice'?reviewAcquiredEntries(data.value,currentPackage.value,currentSession.value,currentDate.value):[]);
const dueReviewLessons=computed(()=>dueLessons({...toRaw(data.value),settings:data.value.settings},currentDate.value));
const hasDueConjugations=computed(()=>dueReviewLessons.value.some(({words})=>words.some(w=>w.conjugation)));
const dueReviewCount=computed(()=>new Set(dueReviewLessons.value.flatMap(({p,words})=>words.map(w=>w.conjugation?'conjugation:'+w.conjugation.lemma:wordKey(p,w)))).size);


const hasReviewInProgress=computed(()=>canContinue(data.value.sessions[MIXED_REVIEW_KEY]));
const hasErrorsInProgress=computed(()=>errorWordCount.value>0&&canContinue(data.value.sessions[MIXED_ERRORS_KEY]));
const hasFavoritesInProgress=computed(()=>canContinue(data.value.sessions[MIXED_FAVORITES_KEY]));
const favoriteWordCount=computed(()=>uniqueVocabularyEntries(data.value.library.flatMap(p=>p.words.filter(w=>data.value.favorites[wordKey(p,w)]).map(w=>({p,w}))),data.value).length+tenseNotebookEntries(data.value,currentDate.value).filter(e=>e.favorite).length);
const errorWordCount=computed(()=>uniqueVocabularyEntries(data.value.library.flatMap(p=>p.words.filter(w=>errorPracticeEligible(data.value,p,w,currentDate.value)).map(w=>({p,w}))),data.value).length+tenseNotebookEntries(data.value,currentDate.value).filter(e=>e.errorActive&&!e.errorDoneToday).length);
const practiceBadges=computed(()=>{if(!supportsStudyReminders())return {};const state={...data.value,reminders:clone(data.value.reminders||{})};return syncPracticeBadges(state,currentDate.value);});
const activeReminderCounts=computed(()=>reminderCounts(data.value,currentDate.value));
const todayReviewFinished=computed(()=>{const run=currentSession.value;return run?.mode==='review'&&run.phase==='done'&&!run.pending?.length&&!run.deferredWordIds?.length&&dueReviewCount.value===0;});
const lessonFinished=computed(()=>['learn','direct'].includes(currentSession.value?.mode)&&currentStats.value?.practice===0&&!currentSession.value?.pending.length);
const nextLesson=computed(()=>{const p=currentSession.value?.importedPractice&&view.value==='practice'?currentImportedCourse.value:currentPackage.value;return p?lessons.value.filter(next=>next.book.id===p.book.id&&next.lesson.order>p.lesson.order).sort((a,b)=>a.lesson.order-b.lesson.order).find(next=>lessonStats(data.value,next).practice):null;});
const todayCount=computed(()=>dailyActivity.value[currentDate.value]?.words.length||0);
const navActive=computed(()=>['manuals','lessons','lesson','recite','practice','conjugation'].includes(view.value)?'books':view.value);
const visibleWords=computed(()=>{
 const pkg=currentPackage.value;if(!pkg)return [];
 const words=pkg.importedLesson
  ?[...pkg.words.filter(isVocabularyWord),...conjugationUnits(data.value,pkg,{lessonOnly:true}).map(unit=>unit.w)]
  :pkg.words.filter(word=>!word.studyDisabled);
 const visible=uniqueVocabularyWords(pkg,words);
 const byOrder=(left,right)=>left.order-right.order;
 if(pkg.importedLesson)return visible.sort(byOrder);
 const learned=word=>Number(getProgress(data.value,pkg,word).notebook!=='practice');
 return visible.sort((left,right)=>
  Number(!!left.lessonAddition)-Number(!!right.lessonAddition)||
  (left.lessonAddition?0:learned(left)-learned(right))||byOrder(left,right));
});
const lessonEntries=shallowRef([]),lessonLoading=ref(false);let lessonLoadRevision=0,lessonEntryBook='';
watch([view,()=>view.value==='lessons'?selectedLessons.value:null,data,currentDate],async()=>{
 const revision=++lessonLoadRevision;if(view.value!=='lessons'){lessonLoading.value=false;return;}
 if(lessonEntryBook!==selectedBookId.value){lessonEntries.value=[];lessonEntryBook=selectedBookId.value;}
 lessonLoading.value=true;const snapshot=data.value,packages=[...selectedLessons.value],entries=[];
 function* prepare(){for(const p of packages){entries.push({p,key:packageKey(p),stats:lessonStats(snapshot,p,currentDate.value),pinned:!!snapshot.pinnedLessons?.[packageKey(p)]});yield;}return entries;}
 try{const result=await runCooperatively(prepare(),{current:()=>revision===lessonLoadRevision});if(revision===lessonLoadRevision)lessonEntries.value=result;}
 catch(error){if(revision===lessonLoadRevision)notice(error.message);}
 finally{if(revision===lessonLoadRevision)lessonLoading.value=false;}
},{immediate:true});
const lexiconRows=shallowRef([]),notebookLimit=ref(80),notebookQuery=ref(''),notebookScroller=ref(null),notebookEntries=shallowRef([]),notebookPreparing=ref(false),notebookViewport=shallowRef({scrollTop:0,columns:1,rowHeight:64,viewportHeight:0});let lexiconRequest,notebookSearchTimer,notebookObserver,notebookResizeObserver,notebookFrame=0;
const notebookSearchField=ref(null);
function clearNotebookSearch(){search.value='';notebookSearchField.value?.focus();}
provide('relatedWordSenses',(word,kind)=>{
 if(kind==='base')return baseWordEntry(lexiconRows.value,data.value.library,word);
 if(kind==='family')return relatedWordFamily(lexiconRows.value,data.value.library,word);
 const lookup=kind==='senses'?relatedWordSenses:kind==='phrase-words'?relatedPhraseWords:relatedSynonyms;
 return lookup(lexiconRows.value,data.value.library,word,kind);
});
const savedDictionaryWords=computed(()=>{
 const entries=new Map();
 for(const p of toRaw(data.value.library))for(const w of p.words){
  const entry={p,w},identity=vocabularyIdentity(w);
  if(w.lexiconId&&!entries.has(w.lexiconId))entries.set(w.lexiconId,entry);
  if(identity&&!entries.has('identity:'+identity))entries.set('identity:'+identity,entry);
 }
 return entries;
});
function relatedFavoriteEntry(entry){
 if(!entry.p.dictionary)return entry;
 const saved=savedDictionaryWords.value;
 const linked=saved.get(entry.w.lexiconId);
 return saved.get('identity:'+vocabularyIdentity(entry.w))||(linked?.w.pos===entry.w.pos?linked:entry);
}
function isFavoriteEntry(p,w){
 const entry=relatedFavoriteEntry({p,w});
 return !!data.value.favorites[wordKey(entry.p,entry.w)]||!!(p.dictionary&&pendingDictionaryFavorite.value===w.lexiconId);
}
provide('relatedFavorites',{
 isFavorite({p,w}){return isFavoriteEntry(p,w);},
 toggleFavorite(entry){const {p,w}=relatedFavoriteEntry(entry);return favorite(w,p);}
});
const relatedListToRestore=shallowRef(null);
provide('relatedListToRestore',relatedListToRestore);
provide('openRelatedWordSense',(entry,{inPreview,hideSource,list})=>{
 entry={...entry,...relatedFavoriteEntry(entry)};
 const parent=reviewDetail.value,practiceDefinition=parent?.practiceDefinition||(!inPreview&&view.value==='practice');
 const backToSenses={parent,list};
 openWordPreview(entry.p,entry.w,{dictionaryRow:entry.dictionaryRow,phraseContext:entry.phraseContext,hideSource,backToSenses,practiceDefinition,
  importDestination:previewImportDestination.value||currentLessonImportDestination(),fromImportSearch:parent?.fromImportSearch});
});
async function loadAllLexicon(library=data.value.library){if(lexiconRows.value.length)return;if(!lexiconRequest)lexiconRequest=(async()=>{try{const r=await fetch(new URL('static/lexicon/french.json',document.baseURI));if(!r.ok)throw Error('词库无法读取 / Dictionnaire indisponible.');const entries=mergeVocabularyDictionary(applyDictionaryReadings(applyFosDictionary((await readJSON(r)).entries)),library);await setPracticeDictionaryAsync(entries);lexiconRows.value=entries;}catch(e){notice(e.message);}finally{lexiconRequest=null;}})();return lexiconRequest;}
watch(search,value=>{clearTimeout(notebookSearchTimer);notebookSearchTimer=setTimeout(()=>notebookQuery.value=value,120);});
watch([notebookTab,notebookQuery],()=>{notebookLimit.value=80;notebookEntries.value=[];notebookViewport.value={...notebookViewport.value,scrollTop:0};nextTick(()=>{const el=notebookScroller.value?.$el||notebookScroller.value;if(el)el.scrollTop=0;});if(notebookTab.value==='all')loadAllLexicon();});
const notebookWindow=computed(()=>notebookWindowRange({count:Math.min(notebookEntries.value.length,notebookLimit.value),...notebookViewport.value}));
const notebookVisibleEntries=computed(()=>notebookEntries.value.slice(notebookTab.value==='all'?notebookWindow.value.start:0,notebookTab.value==='all'?notebookWindow.value.end:notebookLimit.value));
const notebookHeadSpace=computed(()=>notebookTab.value==='all'?notebookWindow.value.head:0),notebookTailSpace=computed(()=>notebookTab.value==='all'?notebookWindow.value.tail:0);
function notebookElement(){const el=notebookScroller.value?.$el||notebookScroller.value;return el?.nodeType===1&&el.isConnected!==false?el:null;}
function requestMoreNotebook(){if(view.value==='notebook'&&!notebookPreparing.value&&notebookEntries.value.length>notebookLimit.value)notebookLimit.value+=80;}
function refreshNotebookViewport(){
 const el=notebookElement();if(!el)return;
 if(notebookTab.value==='all'){
  const style=getComputedStyle(el),columns=style.display==='grid'?Math.max(1,style.gridTemplateColumns.split(/\s+/u).filter(Boolean).length):1;
  const row=el.querySelector('.review-word-row'),rowHeight=row?.offsetHeight||64;
  const metrics={scrollTop:Math.max(0,el.scrollTop-(parseFloat(style.paddingTop)||0)),columns,rowHeight,viewportHeight:el.clientHeight};
  const next=notebookWindowRange({count:Math.min(notebookEntries.value.length,notebookLimit.value),...metrics}),old=notebookWindow.value;
  if(next.start!==old.start||next.end!==old.end||next.head!==old.head||next.tail!==old.tail||columns!==notebookViewport.value.columns||rowHeight!==notebookViewport.value.rowHeight||el.clientHeight!==notebookViewport.value.viewportHeight)notebookViewport.value=metrics;
 }
 if(el.scrollHeight-el.scrollTop-el.clientHeight<300)requestMoreNotebook();
}
function moreNotebook(){if(notebookFrame)return;notebookFrame=requestAnimationFrame(()=>{notebookFrame=0;refreshNotebookViewport();});}
watch([notebookScroller,notebookEntries,notebookTab],()=>nextTick(()=>{
 notebookResizeObserver?.disconnect();const el=notebookElement();if(!el)return;
 if(typeof ResizeObserver!=='undefined'){notebookResizeObserver=new ResizeObserver(moreNotebook);notebookResizeObserver.observe(el);}
 moreNotebook();
}),{flush:'post'});

function dictionarySource(p,w){return {p,w,dictionaryRow:lexiconRows.value.find(e=>e.id===w.lexiconId)};}
let notebookLoadRevision=0;
const exportingNotebook=ref(false);
async function exportNotebook(){
 const tab=notebookTab.value;
 if(exportingNotebook.value||busy.value||!['review','known'].includes(tab))return;
 const title=notebookTabs.find(t=>t.id===tab).zh,date=day();
 exportingNotebook.value=true;
 try{
  const entries=await runCooperatively(notebookEntryWork(data.value,tab,'',Infinity,date,[]));
  if(!entries.length){notice('词本为空 / Carnet vide.');return;}
  const bytes=await runCooperatively(notebookDocument(entries,title,date));
  await download(`启航法语-${title}-${date}.docx`,bytes,notebookMime);
 }catch(error){
  if(error.name!=='AbortError')notice('导出失败，请重试 / Échec de l’exportation.');
 }finally{exportingNotebook.value=false;}
}
function* notebookEntryWork(snapshot,targetTab,query,limit,today,rows,expanded=false){
 const data={value:snapshot},notebookTab={value:targetTab},notebookQuery={value:query},notebookLimit={value:limit},currentDate={value:today};
 const score=notebookSearch(query,expanded),scores=new WeakMap();
 const rank=w=>{if(!score)return 0;if(!scores.has(w))scores.set(w,score(w));return scores.get(w);};
 const matches=w=>rank(w)!==Infinity;

  if(notebookTab.value==='all')return yield* dictionaryNotebookEntrySteps(rows,data.value,{query:notebookQuery.value,limit:notebookLimit.value+1});
  const tab=notebookTab.value,practiceTab=['errors','favorites'].includes(tab),units=(p,w)=>[w];
  let entries=[];for(const p of data.value.library)for(let offset=0;offset<p.words.length;offset+=64){entries.push(...p.words.slice(offset,offset+64).filter(w=>matches(w)&&(tab==='all'?true:['imported'].includes(tab)?importedUnitScope(data.value,p,w,tab).infinitive:tab==='favorites'?units(p,w).some(u=>data.value.favorites[wordKey(p,u)]):tab==='errors'?units(p,w).some(u=>errorPracticeState(data.value,p,u,currentDate.value).active):tab==='review'?units(p,w).some(u=>getProgress(data.value,p,u).notebook==='review'):getProgress(data.value,p,w).notebook===tab)).map(w=>{
    if(tab==='review')return {p,w,...studyPeriod([getProgress(data.value,p,w)],currentDate.value)};
    if(['imported','known'].includes(tab))return {p,w,importBook:'imported'};
    const state=dedicatedPracticeState(data.value,p,w,tab==='errors'?'errors':'direct');
    if(tab==='favorites')return {p,w,practiceCount:state.count,practiced:state.practiced};
    const ownError=errorPracticeState(data.value,p,w,currentDate.value),errors=units(p,w).map(u=>errorPracticeState(data.value,p,u,currentDate.value)).filter(e=>e.active);return {p,w,errorMode:tab==='errors',conjugationOnly:tab==='errors'&&!ownError.active,practiceCount:tab==='errors'?Math.min(...errors.map(e=>e.reviewCount),ownError.active?ownError.reviewCount:Infinity):state.count,practiced:state.practiced,errorCount:Math.max(0,...errors.map(e=>e.errorCount)),errorDoneToday:errors.length>0&&errors.every(e=>e.doneToday)};
  }));yield;}
  const tenses=tenseNotebookEntries(data.value,currentDate.value).filter(e=>matches(e.w)&&(tab==='all'?true:['imported'].includes(tab)?importedUnitScope(data.value,e.p,e.p.words.find(w=>w.id===e.baseWordId),tab).tenses.includes(e.w.conjugation.tense):tab==='favorites'?e.favorite:tab==='errors'?e.errorActive:e.notebook===tab));
  entries=uniqueVocabularyEntries(entries,data.value);entries.push(...tenses);
  if(score?.canExpand&&entries.length<4)return yield* notebookEntryWork(snapshot,targetTab,query,limit,today,rows,true);
  if(tab==='review')return entries.sort((a,b)=>rank(a.w)-rank(b.w)||a.studyDays-b.studyDays);
  const importedAt=e=>{const key=e.tenseEntry?packageKey(e.p)+':'+e.baseWordId:wordKey(e.p,e.w);return data.value.importedWords?.[key]?.at||0;};
  const sorted=tab==='imported'?entries.sort((a,b)=>Number(getProgress(data.value,a.p,a.w).notebook!=='practice')-Number(getProgress(data.value,b.p,b.w).notebook!=='practice')||importedAt(b)-importedAt(a)):tab==='errors'?entries.sort((a,b)=>Number(a.errorDoneToday)-Number(b.errorDoneToday)||b.errorCount-a.errorCount):practiceTab?entries.sort((a,b)=>a.practiceCount-b.practiceCount):entries;
  return score?sorted.sort((a,b)=>rank(a.w)-rank(b.w)):sorted;
}
watch([view,notebookTab,notebookQuery,notebookLimit,data,currentDate,lexiconRows,()=>notebookTab.value==='favorites'?favoriteRevision.value:0],async()=>{
 const revision=++notebookLoadRevision;if(view.value!=='notebook'){notebookPreparing.value=false;return;}
 notebookPreparing.value=true;
 try{const entries=await runCooperatively(notebookEntryWork(data.value,notebookTab.value,notebookQuery.value,notebookLimit.value,currentDate.value,lexiconRows.value),{current:()=>revision===notebookLoadRevision});if(revision===notebookLoadRevision)notebookEntries.value=entries;}
 catch(error){if(revision===notebookLoadRevision)notice(error.message);}
 finally{if(revision===notebookLoadRevision)notebookPreparing.value=false;}
},{immediate:true});

watch([view,notebookTab,notebookLimit,notebookQuery,notebookEntries],()=>nextTick(()=>{notebookObserver?.disconnect();const el=notebookElement()?.querySelector('.notebook-load-sentinel');if(el&&typeof IntersectionObserver!=='undefined'){notebookObserver=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))requestMoreNotebook();},{root:notebookElement(),rootMargin:'240px'});notebookObserver.observe(el);}}),{flush:'post'});

const activityUnitKeys=computed(()=>{
 const result=new Map();
 for(const p of data.value.library)for(const w of p.words){
  if(w.conjugation)continue;
  const unit=packageKey(p)+':'+w.id,concept=logicalVocabularyKey(p,w),info={unit,concept};
  result.set(p.book.id+':'+w.id,info);result.set(unit,info);result.set(wordKey(p,w),info);
  if(!result.has(concept))result.set(concept,info);
 }
 for(const [key,words]of Object.entries(data.value.conjugationDecks||{}))for(const w of words){
  const c=w.conjugation,book=key.split(':')[0],unit=book+':'+c.baseWordId+':'+c.tense,info={unit,concept:'conjugation:'+c.lemma};
  result.set(book+':'+w.id,info);result.set(key+':'+w.id,info);result.set(unit,info);
 }
 return result;
});
function activityUnitKey(id){return activityUnitKeys.value.get(id)?.unit||id;}
function activityConceptKey(id){return activityUnitKeys.value.get(id)?.concept||id;}
function dailyUnitIds(ids){const seen=new Set();return (ids||[]).filter(id=>{const concept=activityConceptKey(id);if(seen.has(concept))return false;seen.add(concept);return true;}).map(activityUnitKey);}
// Display a conjugation lemma once while preserving the stored per-person
// and per-tense history and a real tense link for calendar details.
const dailyActivity=computed(()=>Object.fromEntries(Object.entries(data.value.activity||{}).map(([date,record])=>[date,{...record,words:dailyUnitIds(record.words),reviews:dailyUnitIds(record.reviews)}])));
const shareStats=computed(()=>{
  const date=currentDate.value,all=new Set(Object.values(data.value.activity).flatMap(a=>a.words).map(activityConceptKey));
  const newWords=newWordIdsForDay(data.value,date).map(id=>{
    const [book,wid]=id.split(':'),p=[...data.value.library,...conjugationPackages(data.value)].find(p=>p.book.id===book&&p.words.some(w=>w.id===wid)),w=p?.words.find(w=>w.id===wid);
    if(!w)return null;const shared=selectedExample(w);
    return {id:activityConceptKey(id),word:w.conjugation?w.conjugation.lemma+' · '+w.conjugation.tense:w.forms.map(f=>displayForm(w,f)).join(' / '),pos:w.sourcePos||w.pos,meaning:primaryMeaning(w),ipa:[...new Set(w.forms.map(f=>f.ipa).filter(Boolean))].join(' / '),exampleFr:shared.example?.fr||'',exampleZh:shared.example?.zh||'',source:shared.source||p.book.title+' · '+p.lesson.id};
  }).filter(Boolean).filter((w,i,all)=>all.findIndex(e=>e.id===w.id)===i);
  return {date,today:newWords.length,total:all.size,reviews:dailyActivity.value[date]?.reviews?.length||0,days:Object.values(data.value.activity).filter(a=>a.words?.length).length,lessons:lessons.value.filter(p=>data.value.lessonCompletions?.[packageKey(p)]===date).map(p=>({id:packageKey(p),label:p.book.title+' · '+p.lesson.id})),newWords,words:newWords.map(w=>w.word)};
});
function notice(message){toast.value=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.value='',5500);}
async function load(){fatal.value='';try{const saved=await repo.load();const next=saved||initialState([]);next.settings.learnThreeErrorDefer??=true;next.settings.reviewThreeErrorPause??=true;next.settings.reviewMode||='both';next.settings.articleMode||='choice';next.settings.reminderTime||='08:00';next.settings.shuffleLearning??=false;next.settings.errorAutoRemove??=true;next.settings.reviewReminders??=true;next.settings.errorReminders??=true;next.settings.reviewErrorRetry??=true;next.settings.notifications=next.settings.reviewReminders;const cleaned=removeDemoLessons(next);applyCourseEntrySplits(next);const assets=await prepareBundledContent(next);try{await prepareExampleTranslations(next);}catch(e){notice(e.message);}await yieldToUI();applyMeaningCorrections(next);await yieldToUI();applyTextbookContent(next);applyExampleAudioCorrections(next);await yieldToUI();applyFosContent(next);mergeVocabularyContent(next);await loadAllLexicon(next.library);await repairFosCollisions(next,lexiconRows.value);applyTextbookContent(next);applyRequestedCourseWords(next,lexiconRows.value);mergeVocabularyContent(next);await yieldToUI();ensureConjugationCards(next);migrateSessions(next);await shareVocabularyProgress(next);await yieldToUI();reconcileLearningProgress(next);ensureImportedLessons(next);const conjugationAssets=await prepareConjugationAudio(next,repo);migrateSessions(next);syncPracticeBadges(next);recordLessonCompletions(next);await yieldToUI();await repo.save(next,[...(assets||[]),...conjugationAssets],{isolated:true});data.value=next;savedPreferences=clone(next.settings);const chosen=next.homeSelection?next.homeSelection.lessonKey:next.lastPractice?.lessonKey;const course=[...next.library,...importedLessons(next)].find(p=>packageKey(p)===chosen&&p.book.id!=='personal');selectedKey.value=course?packageKey(course):'';selectedBookId.value=course?.book.id||next.homeSelection?.bookId||'';selectedSessionKey.value=course?sessionKey(course,'learn'):'';ready.value=true;await syncNativeReview(next);notificationPermission.value=getNotificationPermission();checkReviewReminder();}catch(e){fatal.value=e.message;}}
const paintFeedback=yieldToUI;
async function commit(action,assets=[],scope='content',changedWord=null){
 if(busy.value)return false;busy.value=true;
 const sessionOnly=scope==='session',progressOnly=sessionOnly||scope==='progress';
 let previous,next,published=false;
 try{
  if(favoriteWrite)await favoriteWrite;
  await flushPreferences();
  if(!progressOnly)await paintFeedback();
  previous=toRaw(data.value);
  if(progressOnly)next=progressSnapshot(previous);else{try{next=structuredClone(previous);}catch{next=clone(previous);}}
  await action(next);
  if(scope==='content'){await paintFeedback();removeDemoLessons(next);applyCourseEntrySplits(next);await paintFeedback();applyMeaningCorrections(next);await paintFeedback();applyTextbookContent(next);applyExampleAudioCorrections(next);await paintFeedback();applyFosContent(next);}
  if(!progressOnly){const added=ensureConjugationCards(next);if(added)assets=[...assets,...await prepareConjugationAudio(next,repo)];migrateSessions(next);mergeVocabularyContent(next);}
  if(!sessionOnly)await shareVocabularyProgress(next,previous,{paintFirst:false,changedWord});
  const maintenance=!progressOnly||!sessionOnly&&progressNeedsMaintenance(previous,next);
  if(maintenance){ensureImportedLessons(next);syncPracticeBadges(next);recordLessonCompletions(next);}
  data.value=next;published=true;
  if(progressOnly)await repo.saveProgress(next);
  else{await paintFeedback();await repo.save(next,assets,{isolated:true});}
  if(!sessionOnly)paintFeedback().then(()=>syncNativeReview(next)).catch(()=>{});
  return true;
 }catch(e){if(published&&toRaw(data.value)===next)data.value=previous;notice(e.message||'操作失败 / Opération impossible.');return false;}finally{busy.value=false;}
}
const commitProgress=action=>commit(action,[],'progress');
const commitImportedWords=action=>commit(action,[],'import');
function canContinue(s){return !!s&&(s.phase!=='done'||!!s.pending?.length);}
function learningEntryView(){return view.value==='practice'?practiceReturnView.value:view.value==='conjugation'?conjugationReturn.value:view.value==='recite'?(importedReciting.value?importedOrigin.value:recitationOrigin.value):view.value;}
function navigate(target){if(target==='settings'){openSettings();return;}view.value=target;search.value='';}
function chooseLesson(){view.value=selectedBookId.value?'lessons':'manuals';}
async function selectBook(id){
 if(busy.value)return;const course=rememberedLesson(data.value,id,lessons.value),keep=course?packageKey(course):'';
 await selectCourse(id,keep,course?sessionKey(course,'learn'):'');
}
async function selectCourse(book,key,session){
 const previous={book:selectedBookId.value,key:selectedKey.value,session:selectedSessionKey.value};
 selectedBookId.value=book;selectedKey.value=key;selectedSessionKey.value=session;search.value='';view.value='books';
 if(!await commitProgress(d=>rememberHomeSelection(d,book,key))){selectedBookId.value=previous.book;selectedKey.value=previous.key;selectedSessionKey.value=previous.session;}
}
async function selectLesson(p){if(!busy.value)await selectCourse(p.book.id,packageKey(p),sessionKey(p,'learn'));}
function requireSelection(){if(!currentPackage.value){notice('请选择 Lesson / Choisissez une leçon.');return false;}return true;}
async function openRecitation(p=currentPackage.value){if(p?.importedLesson){await startImportedPractice(p);return;}recitationOrigin.value=learningEntryView();importedReciting.value=null;if(!p){requireSelection();return;}selectedBookId.value=p.book.id;selectedKey.value=packageKey(p);selectedSessionKey.value=sessionKey(p,'learn');search.value='';view.value='recite';if(data.value.homeSelection?.lessonKey!==selectedKey.value)await commitProgress(d=>{rememberHomeSelection(d,p.book.id,packageKey(p));});}
function resumePractice(run,from=learningEntryView()){
 practiceReturnView.value=from;
 selectedSessionKey.value=run.key;
 importedReciting.value=null;
 view.value='practice';
}
const practiceEntryLoading=ref(false);
async function runPracticeEntry(action){
 if(busy.value||practiceEntryLoading.value)return;
 practiceEntryLoading.value=true;
 try{await action();}finally{practiceEntryLoading.value=false;}
}
function enterLearningPractice(course=currentPackage.value){
 if(busy.value||practiceEntryLoading.value)return;
 if(!course){requireSelection();return;}
 const stats=course===currentPackage.value?currentStats.value:lessonStats(data.value,course);
 if(stats.total&&stats.completed===stats.total){notice('这课已练完 / Leçon terminée.');return;}
 return runPracticeEntry(()=>startLearningPractice(course,stats));
}
async function startLearningPractice(p,stats){
 if(p?.importedLesson){
  if(view.value==='recite'&&importedReciting.value)await startImportedExercises();
  else{
   importedOrigin.value=learningEntryView();
   await startImportedExercises(p);
   if(['practice','conjugation'].includes(view.value)){selectedBookId.value=p.book.id;selectedKey.value=packageKey(p);}
  }
  return;
 }
 const s=data.value.sessions[sessionKey(p,'learn')]||data.value.sessions[sessionKey(p,'direct')];
 if(s&&s.phase!=='done'){resumePractice(s);return;}
 if(!p.words.some(w=>isVocabularyWord(w)&&getProgress(data.value,p,w).notebook==='practice')&&pendingConjugations(data.value,p).length){await openConjugationPractice(p);return;}
 await begin(stats.practice?'learn':'direct',null,p);
}
async function toggleLessonPin(p){await commit(d=>{d.pinnedLessons||={};const key=packageKey(p);d.pinnedLessons[key]=!d.pinnedLessons[key];});}
function requestLessonReset(p){if(!p)return;confirmation.value={zh:`重新学习 ${p.lesson.id}？`,fr:`Recommencer la leçon ${p.lesson.id} ?`,detail:'本课练习进度将重新开始。 / Les exercices de cette leçon recommenceront.',run:()=>commit(d=>p.importedLesson?resetImportedLesson(d,p):resetLessonProgress(d,p))};}
async function resumeLastPractice(){
 const last=lastPractice.value;if(!last)return;
 const from=learningEntryView();
 if(last.conjugationKey){
  conjugationKey.value=last.conjugationKey;conjugationReturn.value=from;
  if(await commitProgress(d=>advanceConjugationUI(d,last.conjugationKey,true)))view.value='conjugation';
  return;
 }
 const {p,session}=last;
 if(session.importedPractice){
  const course=importedCourses.value.find(p=>packageKey(p)===session.importedLessonKey);
  if(course&&session.importedCourseLearning!==false&&session.phase==='done')return enterLearningPractice(course);
  if(course){selectedBookId.value=course.book.id;selectedKey.value=packageKey(course);}
  resumePractice(session,from);
  return;
 }
 if(session.lessonKey==='review:all'){
  if(session.mode==='review'&&!await commitProgress(d=>startMixedReview(d)))return;
  const tab=session.dictionaryPractice?'all':session.mode==='favorites'?'favorites':session.mode==='errors'?'errors':null;
  if(tab)notebookTab.value=tab;
  search.value='';resumePractice(session,from);return;
 }
 const key=packageKey(p);
 if(session.phase==='done'&&(session.mode==='learn'||session.key===sessionKey(p,'direct'))){
  return enterLearningPractice(lessons.value.find(course=>packageKey(course)===key)||p);
 }
 if(await commitProgress(d=>{rememberHomeSelection(d,p.book.id,key);})){
  selectedBookId.value=p.book.id;selectedKey.value=key;resumePractice(session,from);
 }
}
function openReviewNotebook(){notebookTab.value='review';navigate('notebook');}
function currentLessonImportDestination(){
 if(['lesson','recite'].includes(view.value))return lessonImportDestination(currentPackage.value);
 if(view.value!=='practice')return null;
 const run=currentSession.value;
 if(run?.importedCourseLearning)return lessonImportDestination(currentImportedCourse.value);
 if(run?.mode==='learn')return lessonImportDestination(currentPackage.value);
 return null;
}
function openImportSearchPreview({p,w,dictionaryRow}){
 openWordPreview(p,w,{dictionaryRow,importDestination:{...quickImportDestination.value},fromImportSearch:true});
}
function openWordPreview(p,w,options={}){
 const entry=wordContext(data.value,p,w);
 if(w.conjugationUnit)entry.w={...w,id:entry.w.id,conjugation:{...entry.w.conjugation}};
 reviewDetail.value={...entry,previewKey:wordKey(entry.p,entry.w),tenseEntry:!!w.conjugation,fullPage:true,importDestination:currentLessonImportDestination(),fromImported:!!p.importedLesson,importedLessonKey:p.importedLesson?packageKey(p):null,lessonAddition:w.lessonAddition?{lessonKey:packageKey(p),wordId:w.id}:null,...options};
}
function closeWordPreview(){
 const back=reviewDetail.value?.backToSenses;
 reviewDetail.value=back?.parent||null;
 if(back?.list)relatedListToRestore.value=back.list;
}
const definitionPracticePanel=computed(()=>view.value==='conjugation'?conjugationPanel.value:practicePanel.value);
function continueRelatedDefinition(){
 if(!definitionPracticePanel.value?.continueDefinition())return;
 reviewDetail.value=null;
}
function openPracticeOption(id){
 const run=currentSession.value,feedback=run?.feedback;
 if(busy.value||view.value!=='practice'||!feedback?.correct||feedback.deferred||feedback.question?.kind!=='recognize')return;
 const option=feedback.question.options?.find(choice=>choice.id===id);
 if(!option||!currentPackage.value)return;
 const entry=practiceOptionEntry(data.value,currentPackage.value,option,lexiconRows.value);
 if(entry)openWordPreview(entry.p,entry.w,{dictionaryRow:entry.dictionaryRow,hideSource:run.mode==='review',practiceDefinition:true});
}
function openMoveDialog(){const entry=reviewDetail.value;if(!entry)return;moveSelection.value=defaultNotebookSelection(entry.w);moveDialog.value=entry;reviewDetail.value=null;}
function backFromPractice(){if(!practicePanel.value?.backToQuestion?.())view.value=practiceReturnView.value;}
function openLesson(p){previewLessonKey.value=packageKey(p);search.value='';view.value='lesson';}
async function begin(mode='learn',ids=null,p=currentPackage.value,imported=false,importedLessonKey=null,courseLearning=false){
 const from=learningEntryView();if(!p)return;
 const key=sessionKey(p,mode,ids)+(imported?':collection:'+encodeURIComponent(importedLessonKey||data.value.importedRecitationLesson)+(courseLearning?':course':':word'):'');
 if(await commitProgress(d=>{
  const scope=imported?{importedPractice:true,importedCourseLearning:courseLearning,importedLessonKey:importedLessonKey||d.importedRecitationLesson}:null;
  startSession(d,p,mode,ids,day(),key,scope);
  if(mode==='errors')acknowledgePractice(d,'errors');if(!imported)rememberHomeSelection(d,p.book.id,packageKey(p));
 })){
  if(!imported){selectedBookId.value=p.book.id;selectedKey.value=packageKey(p);}
  resumePractice(data.value.sessions[key],from);
  return true;
 }
 return false;
}
async function startTodayReview(){
 const vocabularyDue=dueReviewLessons.value.some(({words})=>words.some(word=>!word.conjugation));
 if(!hasReviewInProgress.value&&!vocabularyDue&&hasDueConjugations.value){await openConjugationPractice(null,'review');return;}
 if(!vocabularyDue&&!hasReviewInProgress.value)return;
 const from=learningEntryView();
 if(await commitProgress(d=>{startMixedReview(d);acknowledgePractice(d,'review');})){
  practiceReturnView.value=from;selectedSessionKey.value=MIXED_REVIEW_KEY;search.value='';view.value='practice';
 }
}


async function openConjugationPractice(pkg=currentPackage.value,mode='learn'){
 stopPlaying();const from=learningEntryView();let key;
 if(await commitProgress(d=>key=startConjugationSession(d,pkg,mode))){conjugationKey.value=key;conjugationReturn.value=from;view.value='conjugation';reviewDetail.value=null;}
}
function closeConjugationPractice(){stopPlaying();view.value=conjugationReturn.value;}
async function submitConjugation(body,done){const key=conjugationKey.value;let result;if(await commitProgress(d=>{result=answerConjugation(d,key,body);if(body.person_key!==undefined||!result.correct&&!result.deferred&&body.answer!==undefined)advanceConjugationUI(d,key,true);}))done(result);else done(null);}
async function continueConjugation(automatic=false){const key=conjugationKey.value;await commitProgress(d=>advanceConjugationUI(d,key,automatic,true));}
async function showConjugationHint(id,done){const key=conjugationKey.value;let result;const ok=await commitProgress(d=>{result=hintConjugation(d,key,id);});done?.({ok,...result});}
async function answer(value,done){
 try{
  const q=currentSession.value?.question;
  if(!q||busy.value)return;
  const pkg=toRaw(currentPackage.value),key=selectedSessionKey.value;
  const source=wordContext(toRaw(data.value),pkg,toRaw(activeWord.value));
  await commit(d=>submitAnswer(d,pkg,q.id,value,undefined,key),[],'progress',source.w);
 }finally{done?.();}
}
async function next(done){try{const pkg=currentPackage.value,key=selectedSessionKey.value;await commit(d=>advance(d,pkg,undefined,key),[],'session');}finally{done?.();}}
function requestLearningRegroup(){
 const run=currentSession.value,pkg=currentPackage.value;
 if(busy.value||knownPresentation.value||!pkg||!canRegroupLearning(run))return;
 document.activeElement?.blur();
 confirmation.value={zh:'重置分组？',fr:'Refaire les séries ?',detail:'剩余单词会按当前每组词数重新出题。 / Les mots restants seront répartis et repris.',run:async()=>{
  let restarted=false;
  if(await commitProgress(d=>{restarted=regroupLearning(d,pkg,run.key);})&&!restarted)
   notice(run.mode==='review'?'没有待复习的词 / Aucun mot à réviser.':'没有待学的词 / Aucun mot à apprendre.');
 }};
}
function continuePractice(){return runPracticeEntry(advancePracticeGroup);}
async function advancePracticeGroup(){
 const pkg=currentPackage.value,run=currentSession.value,key=selectedSessionKey.value;
 if(!await commit(d=>continueRound(d,pkg,key),[],'session'))return;
 if(currentSession.value?.phase!=='done'||currentSession.value.pending.length)return;
 if(run.importedCourseLearning&&currentImportedCourse.value&&pendingConjugations(data.value,currentImportedCourse.value).length){
  await openConjugationPractice(currentImportedCourse.value);
 }else if(run.mode==='learn'&&pendingConjugations(data.value,pkg).length){
  await openConjugationPractice(pkg);
 }
}
async function hint(){const pkg=currentPackage.value,key=selectedSessionKey.value;if(!currentSession.value?.question?.hinted)await commitProgress(d=>revealHint(d,pkg,key));}
async function retryHint(done){try{const pkg=currentPackage.value,key=selectedSessionKey.value;await commitProgress(d=>retryAfterHint(d,pkg,undefined,key));}finally{done?.();}}
function requestKnown(detail,run,cancel=()=>{}){if(busy.value||confirmation.value){cancel();return;}run();}
function markKnown(w,done,p=currentPackage.value){
 const session=currentSession.value,reviewKey=session?.mode==='review'?session.key:undefined;
 requestKnown(w.forms.map(f=>displayForm(w,f)).join(' / '),async()=>{
  knownPresentation.value=session;
  const saved=await commitProgress(d=>markWordKnown(d,p,w,day(),reviewKey));
  if(!saved){knownPresentation.value=null;done?.(false);return;}
  done(true,()=>{knownPresentation.value=null;});
 },()=>done?.(false));
}
function markPreviewKnown(w,done,p){requestKnown(w.forms.map(f=>displayForm(w,f)).join(' / '),async()=>{let e;const save=p?.dictionary||w.conjugation?commitImportedWords:commitProgress;const saved=!!p&&await save(d=>{if(w.conjugation){moveTense(d,tenseEntry(d,w,p,true),w.conjugation.tense,'known');e={p,w};}else{e=resolveDictionaryEntry(d,dictionarySource(p,w));markWordKnown(d,e.p,e.w);}});if(saved)reviewDetail.value={...reviewDetail.value,...e};done?.(saved);},()=>done?.(false));}
async function favorite(w,p=currentPackage.value){
 if(!p||busy.value)return false;
 const saved=relatedFavoriteEntry({p,w});
 if(!saved.p.dictionary){
  const state=toRaw(data.value),entry=wordContext(state,saved.p,saved.w);
  return saveFavoriteKeys(vocabularyFavoriteKeys(state,entry),!state.favorites[wordKey(entry.p,entry.w)]);
 }
 pendingDictionaryFavorite.value=w.lexiconId;
 try{
  let entry;
  const ok=await commitImportedWords(d=>{
   entry=resolveDictionaryEntry(d,dictionarySource(p,w));
   d.favorites[wordKey(entry.p,entry.w)]=true;
  });
  if(ok&&reviewDetail.value?.p.dictionary&&reviewDetail.value.w.id===w.id)Object.assign(reviewDetail.value,entry);
  return ok;
 }finally{pendingDictionaryFavorite.value='';}
}
async function play(form){if(!form?.audioKey||!masterSoundEnabled())return;try{playing.value=form.id;await playAudio(form,repo,()=>playing.value='');}catch(e){playing.value='';if(e.name!=='NotAllowedError'&&!['practice','conjugation'].includes(view.value))notice(e.message);}}
function stopPlaying(){stopAudio();playing.value='';}
watch(reviewDetail,entry=>{stopPlaying();const form=entry?.w.forms.find(f=>f.audioKey);if(form)play(form);},{flush:'post'});
function practiceDetail(){const entry=reviewDetail.value;if(!entry)return;if(hasFocusedVerbPractice(entry.w)){practiceChoice.value=entry;return;}runWordPractice(entry);}
async function chooseWordPractice(){let entry=practiceChoice.value;if(!entry||busy.value)return;if(entry.w.conjugationPlan?.infinitive===false){let source;if(!await commit(d=>{const context=wordContext(d,entry.p,entry.w),p=d.library.find(p=>packageKey(p)===packageKey(context.p)),w=p?.words.find(w=>w.id===context.w.id);if(!w)throw Error('找不到词条 / Mot introuvable.');w.conjugationPlan={...normalizePlan(w.conjugationPlan),infinitive:true};source={p,w};}))return;entry={...entry,...source};}practiceChoice.value=null;await runWordPractice(entry);}
async function chooseTensePractice(tense){const entry=practiceChoice.value;if(!entry||busy.value)return;const from=learningEntryView();let key;if(await commit(d=>{const resolved=resolveDictionaryEntry(d,entry);key=startWordConjugationPractice(d,resolved,tense);})){practiceChoice.value=null;stopPlaying();reviewDetail.value=null;conjugationKey.value=key;conjugationReturn.value=from;view.value='conjugation';}}
async function runWordPractice(entry){if(entry.p.dictionary){let resolved;if(!await commit(d=>resolved=resolveDictionaryEntry(d,entry)))return;entry=resolved;}if(entry.p.book.id==='personal'&&!entry.fromImported){const pool=reviewPackage(data.value),ids=[wordKey(entry.p,entry.w)],key=sessionKey(pool,'direct',ids);if(await commitProgress(d=>{startSession(d,pool,'direct',ids).dictionaryPractice=true;})){reviewDetail.value=null;selectedSessionKey.value=key;practiceReturnView.value=learningEntryView();view.value='practice';}return;}if(entry.conjugationOnly){await openConjugationPractice({...entry.p,words:[entry.w]},'errors');return;}if(entry.w.conjugation){await openConjugationPractice({...entry.p,words:entry.p.words.filter(w=>w.conjugation?.lemma===entry.w.conjugation.lemma)},entry.errorMode?'errors':'direct');return;}if(entry.errorMode&&errorPracticeState(data.value,entry.p,entry.w,currentDate.value).doneToday){notice('今天已复习 / Déjà révisé aujourd’hui.');return;}reviewDetail.value=null;if(entry.fromImported&&!entry.errorMode){selectedBookId.value=entry.importedLessonKey?.split(':')[0]||'imported';selectedKey.value=entry.importedLessonKey;await begin('direct',[wordKey(entry.p,entry.w)],reviewPackage(data.value),true,entry.importedLessonKey);}else await begin(entry.errorMode?'errors':'direct',[entry.w.id],entry.p);}

async function choosePrimaryMeaning(meaning,entry=reviewDetail.value){
 if(!entry)return;
 const preview=entry===reviewDetail.value?entry:null,source=entry.p.dictionary&&!entry.dictionaryRow?{...entry,...dictionarySource(entry.p,entry.w)}:entry;
 let resolved;
 if(await commit(d=>resolved=setWordPrimaryMeaning(d,source,meaning))&&preview&&reviewDetail.value===preview)reviewDetail.value=resolved;
}
function returnToDefinition(){const entry=moveDialog.value;moveDialog.value=null;if(entry)reviewDetail.value=entry;}
function cancelConfirmation(){const cancel=confirmation.value?.cancel;confirmation.value=null;cancel?.();}
function adjustmentContext(d,entry,create=false){
 if(entry.w.conjugation||isVerb(entry.w))return tenseEntry(d,entry.w,entry.p,create)||entry;
 const resolved=create?resolveDictionaryEntry(d,entry):entry,source=wordContext(d,resolved.p,resolved.w),p=d.library.find(item=>packageKey(item)===packageKey(source.p))||source.p,w=p.words?.find(item=>item.id===source.w.id)||source.w;return {...source,p,w};
}
function selectionStatus(entry,selection){return notebookSelectionStatus(data.value,adjustmentContext(data.value,entry),selection);}
async function adjustSelectedEntries(entry,selection,target){
 const contentChange=entry.p.dictionary||entry.w.conjugation||entry.w.conjugationPlan||isVerb(entry.w)||selection.tenses.length||['add-imported','remove-imported'].includes(target);
 const save=contentChange?commitImportedWords:commitProgress;
 let resolved,result;if(!await save(d=>{resolved=adjustmentContext(d,entry,true);result=applyNotebookSelection(d,resolved,selection,target);}))return null;
 if(result.skipped?.length)notice('已跳过：'+result.skipped.join('、')+' / Éléments déjà appris ignorés.');
 else if(target==='add-imported')notice('已加入导入本 / Ajouté aux mots importés.');
 else if(target==='remove-imported')notice('已移出导入本 / Retiré des mots importés.');
 if(data.value.conjugationSessions?.[conjugationKey.value]?.retired&&view.value==='conjugation')closeConjugationPractice();
 return entry.p.dictionary?{...entry,...resolved}:entry;
}
async function requestMove(target,complete){
 const entry=moveDialog.value;if(!entry||busy.value||!moveSelectionState.value.selected){complete?.(false);return;}
 const selection=clone(toRaw(moveSelection.value));
 if(target==='imported')target=moveSelectionState.value.imported?'remove-imported':'add-imported';
 if(target==='add-imported'){
  returnToDefinition();
  const updated=await adjustSelectedEntries(entry,selection,target);
  if(reviewDetail.value===entry){
   if(updated)reviewDetail.value=updated;
   else{openMoveDialog();moveSelection.value=selection;}
  }
  complete?.(!!updated);
  return;
 }
 const run=async()=>{const updated=await adjustSelectedEntries(entry,selection,target);if(updated){if(target==='favorite')moveDialog.value=updated;else{moveDialog.value=null;reviewDetail.value=updated;}}else if(!moveDialog.value){moveSelection.value=selection;moveDialog.value=entry;}complete?.(!!updated);};
 if(target==='practice'&&!moveSelectionState.value.removeLearned){complete?.(false);return;}
 if(['known','favorite','remove-imported'].includes(target)){run();return;}
 const removing=target==='practice',name=removing?moveSelectionState.value.removeLearned:moveTargets.find(t=>t.id===target),items=[...(selection.infinitive?['原形']:[]),...selection.tenses].join('、');
 moveDialog.value=null;
 confirmation.value={zh:'将'+items+(removing?'':'移到')+name.zh+'？',fr:removing?name.fr+' ?':'Déplacer la sélection vers « '+name.fr+' » ?',detail:'',cancel:()=>{moveSelection.value=selection;moveDialog.value=entry;},run};
}
async function confirm(){const action=confirmation.value?.run;confirmation.value=null;if(action)await action();}
let preferenceTimer,preferencePending=false,preferenceQueue=Promise.resolve(),preferenceRevision=0,savedPreferences;
function flushPreferences(){clearTimeout(preferenceTimer);if(!preferencePending)return preferenceQueue;preferencePending=false;const revision=preferenceRevision,settings=clone(toRaw(data.value.settings));preferenceQueue=preferenceQueue.then(async()=>{await paintFeedback();try{await repo.savePreferences(settings);savedPreferences=settings;if(settings.reviewErrorRetry===false)for(const r of Object.values(data.value.progress))for(const f of Object.values(r.forms||{}))delete f.retryDue;for(const session of Object.values(data.value.sessions))if(session.mode==='errors')session.removeErrors=settings.errorAutoRemove!==false;}catch(e){if(revision===preferenceRevision&&savedPreferences){data.value.settings={...savedPreferences};applyColorTheme(colorThemeId(savedPreferences.colorTheme));}notice(e.message);}});return preferenceQueue;}
function setSetting(key,value){if(busy.value||!ready.value)return;if(!savedPreferences)savedPreferences=clone(toRaw(data.value.settings));if(['learnGroupSize','reviewGroupSize'].includes(key))value=groupSize(value,key==='reviewGroupSize'?10:5);if(key==='colorTheme'){value=colorThemeId(value);applyColorTheme(value);}if(key==='reviewStrategy'&&!reviewStrategies.includes(value))return;
 if(data.value.settings[key]===value)return;
 data.value.settings[key]=value;
 if(key==='reviewStrategy')data.value.settings.reviewMode=value==='spelling'?'spelling':'both';
 preferenceRevision++;preferencePending=true;clearTimeout(preferenceTimer);preferenceTimer=setTimeout(flushPreferences,120);}
function openImportGuide(){const url=new URL('static/使用教程.html#section-4',window.location.href).href;if(nativeHost())window.location.assign(url);else window.open(url,'_blank','noopener');}
function editImportedLessonNote(p){
 if(busy.value||!p?.importedLesson)return;
 lessonNoteEditor.value={id:p.lesson.id,text:p.lesson.note};
}
function closeImportedLessonNote(){if(!busy.value)lessonNoteEditor.value=null;}
async function saveImportedLessonNote(){
 const draft=lessonNoteEditor.value;
 if(!draft||busy.value)return;
 if(await commitProgress(d=>setImportedLessonNote(d,draft.id,draft.text)))closeImportedLessonNote();
}
function lessonImportDestination(p){
 if(p?.importedLesson)return {bookId:p.book.id,lessonId:p.lesson.id};
 if(p&&isTextbook(p.book.id))return {courseKey:packageKey(p),courseTitle:p.book.title.split(' · ')[0],bookId:p.book.id,lessonId:p.lesson.id};
 return null;
}
function openWordImport(p=null,searchWords=false){
 if(p?.importedLesson&&isCompletedImportedLesson(data.value,p.lesson.id))return;
 quickImportDestination.value=lessonImportDestination(p)||{bookId:'imported',lessonId:''};
 quickImportSearch.value=searchWords;
 quickImportOpen.value=true;
}
async function newImportLesson(){const book=quickImportOpen.value?quickImportDestination.value.bookId:['imported'].includes(selectedBookId.value)?selectedBookId.value:'imported';let id;if(await commit(d=>{id=createImportedLesson(d,book);})){if(quickImportOpen.value)quickImportDestination.value={bookId:book,lessonId:id};else{selectedBookId.value=book;view.value='lessons';}}}
async function saveWordImport(entries,dest,followDestination=false){
 let result;
 if(dest.courseKey){
  const saved=await commit(d=>{result=addLessonWords(d,dest.courseKey,entries);});
  return saved?result:null;
 }
 const saved=await commitImportedWords(d=>{
  result=addImportedEntries(d,entries,Date.now(),true,dest);
  if(followDestination&&result.resolved.length)rememberHomeSelection(d,dest.bookId,dest.lessonId?dest.bookId+':'+dest.lessonId:selectedBookId.value===dest.bookId?selectedKey.value:'');
 });
 if(!saved)return null;
 if(followDestination&&result.resolved.length){selectedBookId.value=dest.bookId;selectedKey.value=data.value.homeSelection.lessonKey;view.value='lessons';}
 return importedWordResults(data.value,result);
}
async function applyQuickImport(entries,done,keepOpen=false){
 let rows=null;
 try{
  rows=await saveWordImport(entries,{...quickImportDestination.value},!['recite','notebook'].includes(view.value));
  if(rows)quickImportOpen.value=keepOpen;
 }finally{done(!!rows,rows?.filter(row=>!row.skipped).map(row=>row.lesson)||[],rows||[]);}
}
const importMemberships=computed(()=>{
 const state=data.value,courses=importedCourses.value,cache=new Map();
 return dest=>{
  const key=JSON.stringify([dest.courseKey,dest.bookId,dest.lessonId]);
  if(cache.has(key))return cache.get(key);
  const flags=new Map();
  const add=(p,w,status)=>{
   for(const id of [wordKey(p,w),logicalVocabularyKey(p,w)])if(!flags.has(id))flags.set(id,status);
  };
  if(dest.courseKey){
   const base=state.library.find(p=>packageKey(p)===dest.courseKey);
   if(base){
    for(const w of base.words)if(!w.studyDisabled)add(base,w,'original');
    for(const w of lessonWithAdditions(state,base).words)if(w.lessonAddition)add(base,w,'added');
   }
  }else for(const p of courses){
   if(p.book.id===dest.bookId&&(!dest.lessonId||p.lesson.id===dest.lessonId))for(const w of p.words)add(p,w,'added');
  }
  cache.set(key,flags);
  return flags;
 };
});
const singleImportPlan=ref({infinitive:true,tenses:[]});
function wordImportStatus(entry,dest){
 if(!entry||!dest||entry.w.conjugation)return '';
 const flags=importMemberships.value(dest);
 const status=flags.get(wordKey(entry.p,entry.w))||flags.get(logicalVocabularyKey(entry.p,entry.w))||'';
 return status==='added'&&isVerb(entry.w)?'expand':status;
}
function importPreviewWord(){return importOneWord(reviewDetail.value,previewImportDestination.value);}
function importSearchWord(entry){return importOneWord(entry,{...quickImportDestination.value});}
async function importOneWord(entry,dest){
 if(!entry||!dest||busy.value||['added','original'].includes(wordImportStatus(entry,dest)))return;
 const {p,w}=entry,form=w.forms[0];
 const row=p.dictionary?(entry.dictionaryRow||dictionarySource(p,w).dictionaryRow):{
  word:displayForm(w,form),pos:w.pos,gender:form.gender,existing:{lesson:packageKey(p),word:w.id},
 };
 if(!row){notice('词条暂不可导入 / Mot indisponible.');return;}
 const available=importTenses(row);
 if(available.length){
  singleImportPlan.value={infinitive:true,tenses:[]};
  const existing=new Set();
  for(const cards of Object.values(toRaw(data.value).conjugationDecks||{})){
   for(const card of cards)if(card.conjugation.lemma===row.word&&!card.studyDisabled)existing.add(card.conjugation.tense);
  }
  confirmation.value={zh:'导入 '+row.word,fr:'Importer '+row.word,importTenses:available,existingTenses:[...existing],
   run:()=>saveSingleWordImport(row,dest,normalizePlan(singleImportPlan.value))};
  return;
 }
 await saveSingleWordImport(row,dest,{infinitive:true,tenses:[]});
}
async function saveSingleWordImport(row,dest,conjugationPlan){
 const rows=await saveWordImport([{...row,conjugationPlan}],dest);
 if(!rows)return;
 const added=rows.find(row=>row.added),skip=rows.find(row=>row.skipped)?.skipped;
 if(added)notice('已加入 '+added.lesson+' / Mot ajouté.');
 else if(skip)notice(skip==='known'?'已在已会本 / Déjà acquis.':'已在复习本 / Déjà en révision.');
 else notice(dest.courseKey||dest.lessonId?'已在本课 / Déjà dans cette leçon.':'已在导入本 / Déjà dans le carnet.');
}
async function startImportedPractice(p=null){
 importedOrigin.value=learningEntryView();
 const book=view.value==='notebook'&&['imported'].includes(notebookTab.value)?notebookTab.value:selectedBookId.value;
 const course=p?.importedLesson?p:(currentImportedCourse.value?.book.id===book?currentImportedCourse.value:null)||importedCourses.value.find(p=>p.book.id===book&&packageKey(p)===selectedKey.value)||importedCourses.value.find(p=>p.book.id===book&&lessonStats(data.value,p).practice)||importedCourses.value.find(p=>p.book.id===book);
 if(!course){selectedBookId.value=book||'imported';navigate('lessons');return;}
 const key=packageKey(course);
 selectedBookId.value=course.book.id;selectedKey.value=key;
 const entries=course.words.filter(w=>!w.conjugation);
 if(!entries.length){if(pendingConjugations(data.value,course).length){await openConjugationPractice(course);return;}notice('本课已学完 / Leçon terminée.');navigate('lessons');return;}
 const ids=entries.map(w=>w.id);
 importedReciting.value={lessonKey:key,ids};
 stopPlaying();
 navigate('recite');
 if(data.value.homeSelection?.lessonKey!==key||data.value.importedRecitationLesson!==key||data.value.importedRecitationIds?.join(',')!==ids.join(',')){
  await commitProgress(d=>{d.importedRecitationIds=ids;d.importedRecitationLesson=key;rememberHomeSelection(d,course.book.id,key);});
 }
}
async function startImportedExercises(explicitCourse=null){
 const key=view.value==='practice'?currentSession.value?.importedLessonKey:importedReciting.value?.lessonKey||data.value.importedRecitationLesson;
 const course=explicitCourse||importedCourses.value.find(p=>packageKey(p)===key);if(!course)return;
 const lessonKey=packageKey(course);
 const active=activeImportedSession(data.value,lessonKey);
 const chosen=new Set(explicitCourse?[]:importedReciting.value?course.words.map(w=>w.id):data.value.importedRecitationIds||[]);
 const unlearned=course.words.filter(w=>needsVocabularyLearning(data.value,course,w));
 if(!unlearned.length&&pendingConjugations(data.value,course).length){await openConjugationPractice(course);return;}
 if(active&&view.value!=='practice'){resumePractice(active,importedOrigin.value);return;}
 const waiting=unlearned.length&&view.value!=='practice'?waitingImportedSession(data.value,lessonKey):null;
 if(waiting){
  if(!await commitProgress(d=>continueRound(d,reviewPackage(d),waiting.key)))return;
  const next=data.value.sessions[waiting.key];
  if(next?.phase==='practice'){resumePractice(next,importedOrigin.value);return;}
 }
 let words=unlearned.filter(w=>chosen.has(w.id));if(!words.length)words=unlearned;
 if(!words.length){notice('本课已学完 / Leçon terminée.');return;}
 if(data.value.settings.shuffleLearning)for(let i=words.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[words[i],words[j]]=[words[j],words[i]];}
 const ids=words.map(w=>w.id),order=new Map(ids.map((id,i)=>[id,i])),pool=reviewPackage(data.value);
 pool.words.sort((a,b)=>(order.get(a.id)??Infinity)-(order.get(b.id)??Infinity));
 await begin('direct',ids,pool,true,lessonKey,true);
}

async function removePracticeImported(w){const e=wordContext(data.value,currentPackage.value,w);if(await commit(d=>removeImportedEntry(d,e.p,e.w)))notice('已移出导入本 / Mot retiré.');}
function requestRemoveLessonWord(lessonKey,wordId){
 confirmation.value={zh:'移出本课？',fr:'Retirer de cette leçon ?',detail:'保留这个词的学习记录。 / La progression est conservée.',run:async()=>{
  if(await commit(d=>{if(!removeLessonWord(d,lessonKey,wordId))throw Error('只能移除新增词 / Seuls les mots ajoutés peuvent être retirés.');})){
   if(reviewDetail.value?.lessonAddition?.wordId===wordId)reviewDetail.value=null;
  }
 }};
}
function requestRemoveImported(entry=reviewDetail.value){if(!entry)return;confirmation.value={zh:'移出导入本？',fr:'Retirer des mots importés ?',detail:'保留全部本中的词条和学习记录。 / Le mot et sa progression sont conservés.',run:async()=>{if(await commit(d=>removeImportedEntry(d,entry.p,entry.w,entry.importBook||entry.importedLessonKey?.split(':')[0]||'imported')))reviewDetail.value=null;}};}
function openImport(){importPreview.value=null;importOpen.value=true;}
async function downloadAudioNames(){
  const p=importPreview.value?.pkg;if(!p)return;
  const entries=p.words.flatMap(w=>{
    const grouped=new Map();for(const f of w.forms){const file=f.audio?.split('/').at(-1)||w.sourceAudio||numberedAudioName(w,f)||simpleAudioName(w,f);if(!grouped.has(file))grouped.set(file,[]);grouped.get(file).push(displayForm(w,f));}
    return [...grouped].map(([file,forms])=>[w.audioNumber||'',forms.join(' / '),file]);
  });
  const rows=[['音频编号','法语词条','录音文件'],...entries];
  const escape=value=>{const raw=String(value);return '"'+(/^[=+@-]/.test(raw)?"'"+raw:raw).replaceAll('"','""')+'"';};
  const csv='\uFEFF'+rows.map(row=>row.map(escape).join(',')).join('\r\n');try{await download(`${p.lesson.id}_录音命名清单.csv`,new TextEncoder().encode(csv),'text/csv');}catch(e){if(e.name!=='AbortError')notice(e.message);}
}
async function selectImport(){if(busy.value)return;try{const file=await chooseFile('.zip,.xlsx,.json',true);if(!file?.length)return;busy.value=true;const preview=await parseImport(file,{...importMeta,reservedIds:[...(data.value.reservedWordIds||[]),...Object.keys(data.value.progress).map(k=>k.split(':')[2]),...Object.keys(data.value.favorites).map(k=>k.split(':')[2]),...Object.values(data.value.errors).map(e=>e.wordId)]},data.value.library);const old=data.value.library.find(p=>packageKey(p)===packageKey(preview.pkg));if(old&&!old.demo&&preview.pkg.lesson.version<=old.lesson.version)throw new Error('请选择更高版本的课次包 / Une version plus récente est requise.');importConjugationPlan.value={infinitive:true,tenses:[]};importPreview.value=preview;}catch(e){notice(`导入检查 / Vérification : ${e.message}`);}finally{busy.value=false;}}
async function applyImport(){const preview=importPreview.value;if(!preview)return;if(await commit(d=>{const pkg=clone(preview.pkg);for(const w of pkg.words)if(isVerb(w))w.conjugationPlan=clone(importConjugationPlan.value);installLesson(d,pkg);},preview.assets)){importOpen.value=false;importPreview.value=null;openRecitation(preview.pkg);notice('课次已导入 / Leçon importée.');}}
async function backup(){await flushPreferences();if(busy.value)return;busy.value=true;try{await favoriteWrite;await flushOralRecords();await download(`qihang-records-${day()}.zip`,await exportBackup(clone(data.value),repo),'application/zip');notice('全部记录已备份 / Données sauvegardées.');}catch(e){notice(e.message);}finally{busy.value=false;}}
async function restore(droppedFile){await flushPreferences();try{const file=droppedFile instanceof File?droppedFile:await chooseFile('.zip');if(!file)return;busy.value=true;const restored=await readBackup(file);busy.value=false;confirmation.value={zh:restored.records?'用备份替换全部学习记录？':'恢复词汇记录？',fr:'Restaurer cette sauvegarde ?',detail:restored.records?'会替换学习进度、语法及口语记录；模型和绑定保留。 / Les progrès et l’historique seront remplacés.':'此备份只替换词汇记录，保留语法和口语。 / Seul le vocabulaire sera remplacé.',run:async()=>{if(busy.value)return;busy.value=true;try{await favoriteWrite;await flushOralRecords();chooseMode('vocabulary');await nextTick();await restoreBrowserBackup(restored);settingsOpen.value=false;await load();grammarSettings.value=readGrammarSettings();navigate('books');notice('记录已恢复 / Données restaurées.');}catch(e){notice(e.message);}finally{busy.value=false;}}};}catch(e){notice(e.message);}finally{busy.value=false;}}
watch([view,selectedKey],()=>{stopAudio();playing.value='';if(typeof window!=='undefined')window.scrollTo({top:0,behavior:'instant'});});
async function prepareDesktopClose(){try{for(let n=0;busy.value&&n<300;n++)await new Promise(r=>setTimeout(r,10));if(busy.value)throw Error('记录尚在保存');await favoriteWrite;await flushPreferences();await flushOralRecords();stopAudio();window.chrome?.webview?.postMessage({type:'qihang-close-ready'});}catch(e){window.chrome?.webview?.postMessage({type:'qihang-close-ready',error:e.message});}}
function preventBackupNavigation(event){if(event.dataTransfer?.types?.includes('Files'))event.preventDefault();}
function dropBackup(event){if(!event.dataTransfer?.files?.length)return;event.preventDefault();if(busy.value)return;const files=[...event.dataTransfer.files];if(files.length!==1||!files[0].name.toLowerCase().endsWith('.zip')){notice('请拖入一个备份 ZIP / Déposez un fichier ZIP de sauvegarde.');return;}restore(files[0]);}
let reminderTimer,reviewNotification,reminderChecking=false;
async function startNextLesson(){if(nextLesson.value)await openRecitation(nextLesson.value);else{if(currentSession.value?.importedPractice)selectedBookId.value=currentImportedCourse.value?.book.id||selectedBookId.value;navigate('lessons');}}
async function startFavorites(){const from=learningEntryView();if(!data.value.library.some(p=>p.words.some(w=>isVocabularyWord(w)&&data.value.favorites[wordKey(p,w)]))&&pendingConjugations(data.value,null,'favorites').length){await openConjugationPractice(null,'favorites');return;}if(!favoriteWordCount.value&&!hasFavoritesInProgress.value)return;if(await commitProgress(d=>startFavoritePractice(d))){practiceReturnView.value=from;selectedSessionKey.value=MIXED_FAVORITES_KEY;view.value='practice';}}
async function startErrors(){const from=learningEntryView();if(!data.value.library.some(p=>p.words.some(w=>isVocabularyWord(w)&&errorPracticeEligible(data.value,p,w)))&&pendingConjugations(data.value,null,'errors').length){await openConjugationPractice(null,'errors');return;}if(!errorWordCount.value&&!hasErrorsInProgress.value)return;if(await commitProgress(d=>{startErrorPractice(d);acknowledgePractice(d,'errors');})){practiceReturnView.value=from;selectedSessionKey.value=MIXED_ERRORS_KEY;view.value='practice';}}
function reviewCountdown(entry,fr=false){const n=entry.tenseEntry?entry.daysLeft:reviewDaysLeft(data.value,entry.p,entry.w,currentDate.value);return n===null?'—':n===0?(fr?'À réviser':'今天复习'):(fr?'Dans '+n+' j':'剩余 '+n+' 天复习');}
async function setReminderTime(e){const value=e.detail?.value;if(/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))await setSetting('reminderTime',value);}
async function toggleNotifications(enabled=!data.value.settings.reviewReminders){
 if(!supportsStudyReminders())return;
 if(!enabled){await commit(d=>{d.settings.reviewReminders=false;d.settings.notifications=false;});return;}
 await commit(d=>{d.settings.reviewReminders=true;d.settings.notifications=true;});
 try{notificationPermission.value=await allowNotifications();if(notificationPermission.value==='granted'){syncNativeReview(data.value,{force:true});checkReviewReminder();}else notice('请允许应用通知 / Autorisez les notifications.');}catch(e){notice(e.message);}
}

async function laterReview(){if(await commit(d=>snoozeReminder(d))){reviewReminderOpen.value=false;reviewNotification?.close();}}
async function reviewNow(){
  reviewReminderOpen.value=false;if(popupReminderCounts.value.review)await startTodayReview();else if(popupReminderCounts.value.errors){notebookTab.value='errors';await startErrors();}
}
async function checkReviewReminder(){
  clockNow.value=Date.now();
  if(ready.value&&!busy.value&&Object.values(data.value.sessions||{}).some(s=>s.mode==='review'&&(s.reviewDate||s.started)!==day()))await commitProgress(d=>refreshReviewQueues(d));
  if(!supportsStudyReminders()||!ready.value||busy.value||reminderChecking||(!activeReminderCounts.value.review&&!activeReminderCounts.value.errors))return;
  reminderChecking=true;
  try{
    if(activeMode.value==='vocabulary'&&!settingsOpen.value&&!learningAdjustOpen.value&&!modeDrawerOpen.value&&document.visibilityState==='visible'&&shouldRemind(data.value)&&view.value!=='practice'&&!help.value&&!shareOpen.value&&!importOpen.value&&!confirmation.value&&!moveDialog.value&&!reviewDetail.value){const counts=popupCounts(data.value);if(await commit(d=>markReminderShown(d))){popupReminderCounts.value=counts;reviewReminderOpen.value=true;}}
    if(data.value.settings.notifications&&shouldNotifyReview(data.value)){
      try{const counts=notificationCounts(data.value);reviewNotification=notifyReview(counts,()=>{notebookTab.value=counts.review?'review':'errors';navigate('notebook');});if(reviewNotification)await commit(d=>markNotificationSent(d,counts));}catch{notice('通知不可用 / Notifications indisponibles.');}
    }
  }finally{reminderChecking=false;}
}
function onVisibility(){if(document.visibilityState==='hidden')flushPreferences();if(document.visibilityState==='visible'){notificationPermission.value=getNotificationPermission();syncNativeReview(data.value,{force:true});checkReviewReminder();}}
function dismissPracticeSettings(){
 const backdrop=document.querySelector('.practice-settings-layer:not(.practice-settings-leave-active) [data-practice-settings-back]');
 if(!backdrop)return false;
 backdrop.click();return true;
}
function nativeBack(e){if(dismissPracticeSettings()){e.preventDefault();return;}if(learningAdjustOpen.value){closeLearningAdjust();e.preventDefault();return;}if(modeDrawerOpen.value){modeDrawerOpen.value=false;e.preventDefault();return;}if(notebookDrag.value){openNotebookDrag({phase:'cancel'});e.preventDefault();return;}if(confirmation.value){cancelConfirmation();e.preventDefault();return;}if(practiceChoice.value){practiceChoice.value=null;e.preventDefault();return;}if(lessonNoteEditor.value){closeImportedLessonNote();e.preventDefault();return;}const importBack=document.querySelector('.quick-import-page:not(.page-fade-leave-active):not([inert]) [data-quick-import-back]');if(importBack){importBack.click();e.preventDefault();return;}const senseClose=document.querySelector('.other-senses-page:not(.page-fade-leave-active) [data-word-senses-close]');if(senseClose){senseClose.click();e.preventDefault();return;}const close=document.querySelector('.conjugation-details:not(.page-fade-leave-active):not([inert]) [data-conjugation-close]');if(close){close.click();e.preventDefault();return;}if(reviewDetail.value){closeWordPreview();e.preventDefault();return;}if(moveDialog.value?.fromImportSearch){returnToDefinition();e.preventDefault();return;}if(view.value==='conjugation'){closeConjugationPractice();e.preventDefault();return;}if(quickImportOpen.value){quickImportOpen.value=false;}else if(modeDrawerOpen.value){modeDrawerOpen.value=false;}else if(importOpen.value){importOpen.value=false;importPreview.value=null;}else if(shareOpen.value)shareOpen.value=false;else if(help.value)help.value=null;else if(confirmation.value)cancelConfirmation();else if(reviewDetail.value)closeWordPreview();else if(moveDialog.value)returnToDefinition();else if(reviewReminderOpen.value)reviewReminderOpen.value=false;else if(settingsOpen.value)settingsOpen.value=false;else if(activeMode.value==='grammar'){if(!grammarMode.value?.handleBack())modeDrawerOpen.value=true;}else if(activeMode.value==='oral')modeDrawerOpen.value=true;else if(view.value==='practice')backFromPractice();else if(view.value==='lesson')view.value='lessons';else if(view.value==='recite')navigate(importedReciting.value?importedOrigin.value:recitationOrigin.value);else if(view.value==='manuals'||view.value==='lessons')navigate('books');else if(view.value!=='books')navigate('books');else return;e.preventDefault();}
function onNativeReview(event){chooseMode('vocabulary');notebookTab.value=event.detail?.notebook==='errors'?'errors':'review';navigate('notebook');}
function onEscape(e){if(e.key==='Escape'){if(dismissPracticeSettings()){e.preventDefault();return;}if(learningAdjustOpen.value){closeLearningAdjust();e.preventDefault();return;}if(modeDrawerOpen.value){modeDrawerOpen.value=false;e.preventDefault();return;}if(notebookDrag.value){openNotebookDrag({phase:'cancel'});e.preventDefault();return;}if(confirmation.value){cancelConfirmation();e.preventDefault();return;}if(practiceChoice.value){practiceChoice.value=null;e.preventDefault();return;}if(lessonNoteEditor.value){closeImportedLessonNote();e.preventDefault();return;}const importBack=document.querySelector('.quick-import-page:not(.page-fade-leave-active):not([inert]) [data-quick-import-back]');if(importBack){importBack.click();e.preventDefault();return;}const senseClose=document.querySelector('.other-senses-page:not(.page-fade-leave-active) [data-word-senses-close]');if(senseClose){senseClose.click();e.preventDefault();return;}const close=document.querySelector('.conjugation-details:not(.page-fade-leave-active):not([inert]) [data-conjugation-close]');if(close){close.click();e.preventDefault();return;}if(reviewDetail.value){closeWordPreview();e.preventDefault();return;}if(moveDialog.value?.fromImportSearch){returnToDefinition();e.preventDefault();return;}if(view.value==='conjugation'){closeConjugationPractice();e.preventDefault();return;}if(quickImportOpen.value)quickImportOpen.value=false;else if(modeDrawerOpen.value)modeDrawerOpen.value=false;else if(importOpen.value){importOpen.value=false;importPreview.value=null;}else if(shareOpen.value)shareOpen.value=false;else if(help.value)help.value=null;else if(confirmation.value)cancelConfirmation();else if(moveDialog.value)returnToDefinition();else if(reviewDetail.value)closeWordPreview();else if(settingsOpen.value)settingsOpen.value=false;else if(activeMode.value==='grammar'){if(!grammarMode.value?.handleBack())modeDrawerOpen.value=true;}else if(activeMode.value==='oral')modeDrawerOpen.value=true;else if(view.value==='practice')backFromPractice();}}
watch(()=>reviewReminderOpen.value?activeReminderCounts.value:null,counts=>{
 if(counts&&!counts.review&&!counts.errors)reviewReminderOpen.value=false;
});
let stopAccessibility,stopNotebookHold;onMounted(()=>{stopNotebookHold=installNotebookHold(openNotebookDrag);if(window.chrome?.webview)document.documentElement.classList.add('qihang-desktop');stopAccessibility=accessibleButtons();load();reminderTimer=setInterval(checkReviewReminder,30000);document.addEventListener('visibilitychange',onVisibility);document.addEventListener('keydown',onEscape);window.addEventListener('qihang-back',nativeBack);window.addEventListener('qihang-review-open',onNativeReview);window.addEventListener('qihang-resume',onVisibility);window.addEventListener('dragover',preventBackupNavigation);window.addEventListener('drop',dropBackup);window.addEventListener('qihang-backup',backup);window.addEventListener('qihang-host-close',prepareDesktopClose);});
onUnmounted(()=>{notebookLoadRevision++;lessonLoadRevision++;flushPreferences();clearTimeout(notebookSearchTimer);notebookObserver?.disconnect();notebookResizeObserver?.disconnect();cancelAnimationFrame(notebookFrame);clearTimeout(notebookDragTimer);clearDragFrame();stopNotebookHold?.();stopAccessibility?.();clearTimeout(toastTimer);clearInterval(reminderTimer);reviewNotification?.close();document.removeEventListener('visibilitychange',onVisibility);document.removeEventListener('keydown',onEscape);window.removeEventListener('qihang-back',nativeBack);window.removeEventListener('qihang-review-open',onNativeReview);window.removeEventListener('qihang-resume',onVisibility);window.removeEventListener('dragover',preventBackupNavigation);window.removeEventListener('drop',dropBackup);window.removeEventListener('qihang-backup',backup);window.removeEventListener('qihang-host-close',prepareDesktopClose);stopAudio();});
</script>
