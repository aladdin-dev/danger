(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))t(e);new MutationObserver(e=>{for(let n of e)if(n.type===`childList`)for(let e of n.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&t(e)}).observe(document,{childList:!0,subtree:!0});function t(e){var t;if(e.ep)return;e.ep=!0;let n=(t={},e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t);fetch(e.href,n).catch(()=>{})}})();var o={"lava-warning":{file:`lava-warning.wav`,text:`Пол — это лава! Через пять, четыре, три, два, один.`},"rocks-warning":{file:`rocks-warning.wav`,text:`С неба сыпятся камни! Через пять, четыре, три, два, один.`},danger:{file:`danger.wav`,text:`Опасность!`},"clear-lava":{file:`clear-lava.wav`,text:`Опасность миновала. Пол больше не лава.`},"clear-rocks":{file:`clear-rocks.wav`,text:`Опасность миновала.`},"clear-both":{file:`clear-both.wav`,text:`Опасность миновала. Пол больше не лава. Камни больше не падают.`}},y=Object.keys(o),ue=`audio/sfx/toy-buzzer.wav`,r=.5,i=.06,a=.08,e=class{baseUrl;onSpeakingChange;context=null;buffers=new Map;rawBuffers=new Map;rawRequests=new Map;loadPromise=null;currentSource=null;playToken=0;speakingValue=!1;signalBuffer=null;signalRawBuffer=null;signalRawRequest=null;signalSource=null;signalDuckGain=null;signalMasterGain=null;signalCommandToken=0;constructor(e={}){var t;this.baseUrl=(t=e.baseUrl??`/`).endsWith(`/`)?t:`${t}/`,this.onSpeakingChange=e.onSpeakingChange}get speaking(){return this.speakingValue}get isLoaded(){return this.buffers.size===y.length&&this.signalBuffer!==null}get signalPlaying(){return this.signalSource!==null}prewarm(){for(let e of y)this.fetchRaw(e).catch(()=>void 0);this.fetchSignalRaw().catch(()=>void 0)}async unlockAndLoad(){await this.ensureContext(),this.isLoaded||(this.loadPromise||=this.loadAll().catch(e=>{throw this.loadPromise=null,e}),await this.loadPromise)}async play(e){let t=++this.playToken;try{await this.unlockAndLoad()}catch{t===this.playToken&&this.setSpeaking(!1);return}if(t!==this.playToken)return;let n=this.context,r=this.buffers.get(e);if(!n||!r)return;if(n.state===`suspended`)try{await n.resume()}catch{}if(t!==this.playToken)return;this.stopCurrentSource();let i=n.createBufferSource();i.buffer=r,i.connect(n.destination),this.currentSource=i,this.setSpeaking(!0),i.onended=()=>{this.currentSource===i&&(this.currentSource=null,i.disconnect(),this.setSpeaking(!1))};try{i.start()}catch{this.currentSource===i&&(this.currentSource=null),i.disconnect(),this.setSpeaking(!1)}}startSignal(){let e=++this.signalCommandToken;(async()=>{try{if(await this.unlockAndLoad(),e!==this.signalCommandToken||this.signalSource)return;let t=this.context,n=this.signalBuffer;if(!t||!n)return;if(t.state===`suspended`)try{await t.resume()}catch{}if(e!==this.signalCommandToken||this.signalSource)return;this.startSignalSource(t,n)}catch{}})()}stopSignal(e=a){this.signalCommandToken+=1,this.stopSignalSource(e)}stopAll(){this.playToken+=1,this.stopCurrentSource(),this.setSpeaking(!1),this.stopSignal()}async ensureContext(){if(!this.context){let e=function(){if(typeof window>`u`)return null;let e=window;return window.AudioContext??e.webkitAudioContext??null}();if(!e)throw Error(`Браузер не поддерживает воспроизведение звука.`);this.context=new e({latencyHint:`interactive`})}this.context.state===`suspended`&&await this.context.resume()}async loadAll(){await this.ensureContext();let e=this.context;if(!e)throw Error(`Звук недоступен.`);let[t,n]=await Promise.all([Promise.all(y.map(async t=>{let n=await this.fetchRaw(t);return[t,await e.decodeAudioData(n.slice(0))]})),this.decodeSignal(e)]);for(let[e,n]of t)this.buffers.set(e,n);this.signalBuffer=n}async decodeSignal(e){let t=await this.fetchSignalRaw();return e.decodeAudioData(t.slice(0))}fetchRaw(e){let t=this.rawBuffers.get(e);if(t)return Promise.resolve(t);let n=this.rawRequests.get(e);if(n)return n;let r=fetch(`${this.baseUrl}audio/alisa/${o[e].file}`).then(async t=>{if(!t.ok)throw Error(`Не удалось загрузить реплику: ${t.status}`);let n=await t.arrayBuffer();return this.rawBuffers.set(e,n),n}).finally(()=>{this.rawRequests.delete(e)});return this.rawRequests.set(e,r),r}fetchSignalRaw(){if(this.signalRawBuffer)return Promise.resolve(this.signalRawBuffer);if(this.signalRawRequest)return this.signalRawRequest;let e=fetch(`${this.baseUrl}${ue}`).then(async e=>{if(!e.ok)throw Error(`Не удалось загрузить звуковой сигнал: ${e.status}`);let t=await e.arrayBuffer();return this.signalRawBuffer=t,t}).finally(()=>{this.signalRawRequest=null});return this.signalRawRequest=e,e}startSignalSource(e,t){let n=null,a=null,o=null;try{n=e.createBufferSource(),n.buffer=t,n.loop=!0,n.loopStart=0,n.loopEnd=t.duration,a=e.createGain(),a.gain.value=this.speakingValue?r:1,o=e.createGain(),o.gain.value=0,n.connect(a),a.connect(o),o.connect(e.destination);let s=e.currentTime;o.gain.setValueAtTime(0,s),o.gain.linearRampToValueAtTime(1,s+i),this.signalSource=n,this.signalDuckGain=a,this.signalMasterGain=o,n.onended=()=>{this.signalSource===n&&(this.signalSource=null,this.signalDuckGain=null,this.signalMasterGain=null);try{n?.disconnect(),a?.disconnect(),o?.disconnect()}catch{}},n.start(s)}catch{this.signalSource===n&&(this.signalSource=null,this.signalDuckGain=null,this.signalMasterGain=null);try{n?.disconnect(),a?.disconnect(),o?.disconnect()}catch{}}}stopSignalSource(e){let t=this.signalSource,n=this.signalMasterGain,r=this.signalDuckGain;if(!t||!n)return;this.signalSource=null,this.signalMasterGain=null,this.signalDuckGain=null,t.onended=()=>{try{t.disconnect(),r?.disconnect(),n.disconnect()}catch{}};let i=this.context;if(i)try{let r=i.currentTime,a=r+Math.max(.005,Math.min(e,1)),o=n.gain;typeof o.cancelAndHoldAtTime==`function`?o.cancelAndHoldAtTime(r):(o.cancelScheduledValues(r),o.setValueAtTime(o.value,r)),o.linearRampToValueAtTime(0,a),t.stop(a+.02)}catch{try{t.stop()}catch{}}else try{t.stop()}catch{}}updateSignalDucking(){let e=this.context,t=this.signalDuckGain;if(e&&t)try{let n=e.currentTime,i=this.speakingValue?r:1,a=this.speakingValue?.035:.12;t.gain.setTargetAtTime(i,n,a)}catch{}}stopCurrentSource(){let e=this.currentSource;if(e){this.currentSource=null,e.onended=null;try{e.stop()}catch{}e.disconnect()}}setSpeaking(e){this.speakingValue!==e&&(this.speakingValue=e,this.updateSignalDucking(),this.onSpeakingChange?.(e))}},s={signalLeadMs:2e3,countdownMs:5e3,reminderMs:3e3,extraHazardMinDelayMs:1500,extraHazardGuardMs:250,clearedBannerMs:5e3,addedBannerMs:4e3},c={intervalMinSec:{min:5,max:600},intervalMaxSec:{min:5,max:600},lavaDurationSec:{min:8,max:300},rocksDurationSec:{min:8,max:300},overlapChancePercent:{min:0,max:100}},l=`poly-to-lava:settings:v1`,u={intervalMinSec:20,intervalMaxSec:40,lavaDurationSec:20,rocksDurationSec:15,overlapChancePercent:50},d=[`intervalMinSec`,`intervalMaxSec`,`lavaDurationSec`,`rocksDurationSec`,`overlapChancePercent`];function f(e,t){return`Введите целое число от ${e} до ${t}.`}function p(e){let t={};for(let n of d){let r=e[n];if(!Number.isFinite(r)||!Number.isInteger(r)){t[n]=`Введите целое число.`;continue}let{min:i,max:a}=c[n];(r<i||r>a)&&(t[n]=f(i,a))}return!t.intervalMinSec&&!t.intervalMaxSec&&e.intervalMaxSec<e.intervalMinSec&&(t.intervalMaxSec=`«До» должно быть не меньше «от».`),t}function m(e){return Object.keys(p(e)).length===0}function h(e,t){try{e?.setItem(l,JSON.stringify(t))}catch{}}var g={now:()=>performance.now(),setTimer:(e,t)=>globalThis.setTimeout(e,Math.max(0,t)),clearTimer:e=>globalThis.clearTimeout(e),random:Math.random};function _(e){return{...e}}function v(e){return Math.min(Math.max(e,0),1-2**-52)}var t=class{deps;callbacks;running=!1;settings=null;wave=null;nextHazardAt=null;signalActive=!1;lastAdded=null;lastCleared=null;sessionStartedAt=null;timers=[];generation=0;constructor(e={},t={}){this.deps={...g,...e},this.callbacks=t}setCallbacks(e){this.callbacks=e}isRunning(){return this.running}start(e){if(this.running)throw Error(`Игра уже запущена.`);if(!m(e))throw Error(`Настройки игры некорректны.`);let t=this.deps.now();this.cancelTimers(),this.settings=_(e),this.running=!0,this.wave=null,this.signalActive=!1,this.lastAdded=null,this.lastCleared=null,this.sessionStartedAt=t,this.nextHazardAt=t+this.pickDelayMs(this.settings),this.scheduleAll()}stop(){if(!this.running)return;this.cancelTimers();let e=this.signalActive;this.running=!1,this.wave=null,this.nextHazardAt=null,this.signalActive=!1,this.lastAdded=null,this.lastCleared=null,this.sessionStartedAt=null,e&&this.callbacks.onSignalStop?.(),this.callbacks.onStopped?.()}getSnapshot(e=this.deps.now()){let t=this.running?this.wave?this.wave.phase===`warning`?`warning`:`danger`:`calm`:`stopped`,n=[],r=null,i=null;if(this.wave){let e=this.wave;e.phase===`warning`?n.push({kind:e.firstKind,state:`warning`,warningEndsAt:e.warningEndsAt}):(r=e.endsAt??null,i=e.nextReminderAt??null,n.push({kind:e.firstKind,state:`active`,activatedAt:e.activatedAt,added:!1}),e.extra&&(e.extra.active?n.push({kind:e.extra.kind,state:`active`,activatedAt:e.extra.activatedAt,added:!0,addedMs:this.settings?this.durationMs(e.extra.kind,this.settings):void 0}):n.push({kind:e.extra.kind,state:`warning`,warningEndsAt:e.extra.warningEndsAt,added:!0})))}return{status:t,settings:this.settings?_(this.settings):null,nextHazardAt:t===`calm`?this.nextHazardAt:null,signalActive:this.signalActive,nextSignalAt:t===`calm`&&!this.signalActive&&this.nextHazardAt!==null?this.nextHazardAt-s.signalLeadMs:null,nextReminderAt:i,endsAt:r,hazards:n,lastAdded:this.lastAdded,lastCleared:this.lastCleared,sessionStartedAt:this.sessionStartedAt}}setTimer(e,t){let n=this.generation,r=this.deps.setTimer(()=>{n===this.generation&&t()},Math.max(0,Math.ceil(e)));this.timers.push(r)}cancelTimers(){this.generation+=1;let e=this.timers;this.timers=[];for(let t of e)this.deps.clearTimer(t)}scheduleAll(){if(this.cancelTimers(),!this.running)return;let e=this.deps.now();if(!this.wave){if(this.nextHazardAt!==null){if(!this.signalActive){let t=this.nextHazardAt-s.signalLeadMs;this.setTimer(t-e,()=>this.onSignalStart())}this.setTimer(this.nextHazardAt-e,()=>this.onNextHazard())}return}let t=this.wave;if(t.phase===`warning`){this.setTimer(t.warningEndsAt-e,()=>this.onWarningEnd());return}let n=t.endsAt;t.secondStartAt!==null&&this.setTimer(t.secondStartAt-e,()=>this.onExtraWarningStart()),t.extra&&!t.extra.active&&this.setTimer(t.extra.warningEndsAt-e,()=>this.onExtraWarningEnd()),t.nextReminderAt!==void 0&&t.nextReminderAt<n&&this.setTimer(t.nextReminderAt-e,()=>this.onReminder()),this.setTimer(n-e,()=>this.onWaveEnd())}onSignalStart(){this.running&&!this.wave&&!this.signalActive&&this.settings&&(this.signalActive=!0,this.callbacks.onSignalStart?.(),this.scheduleAll())}onNextHazard(){if(!this.running||this.wave||!this.settings)return;let e=this.deps.now(),t=v(this.deps.random())<.5?`lava`:`rocks`;this.nextHazardAt=null,this.signalActive||(this.signalActive=!0,this.callbacks.onSignalStart?.()),this.lastCleared=null,this.lastAdded=null,this.wave={firstKind:t,phase:`warning`,warningEndsAt:e+s.countdownMs,secondStartAt:null,pendingKind:null,extra:null},this.callbacks.onWarning?.(t,!1),this.scheduleAll()}onWarningEnd(){let e=this.wave,t=this.settings;if(!this.running||!e||!t||e.phase!==`warning`)return;let n=this.deps.now(),r=n+this.durationMs(e.firstKind,t);e.phase=`danger`,e.activatedAt=n,e.endsAt=r,e.nextReminderAt=n+s.reminderMs;let i=e.firstKind===`lava`?`rocks`:`lava`,a=this.durationMs(i,t),o=r-s.countdownMs-s.extraHazardGuardMs,c=n+s.extraHazardMinDelayMs,l=t.overlapChancePercent>0&&v(this.deps.random())*100<t.overlapChancePercent;e.secondStartAt=null,e.pendingKind=null,l&&a>0&&o>=c&&(e.secondStartAt=Math.round(c+v(this.deps.random())*(o-c)),e.pendingKind=i),this.callbacks.onDangerStarted?.(e.firstKind),this.scheduleAll()}onReminder(){let e=this.wave;if(!this.running||!e||e.phase!==`danger`||e.endsAt===void 0)return;let t=this.deps.now();if(t>=e.endsAt)return;this.callbacks.onDangerReminder?.();let n=(e.nextReminderAt??t)+s.reminderMs;n<=t&&(n=t+s.reminderMs),e.nextReminderAt=n,this.scheduleAll()}onExtraWarningStart(){let e=this.wave;if(!this.running||!e||e.phase!==`danger`)return;let t=e.pendingKind;if(!t)return;let n=this.deps.now();e.secondStartAt=null,e.extra={kind:t,active:!1,warningEndsAt:n+s.countdownMs},e.nextReminderAt=void 0,this.callbacks.onWarning?.(t,!0),this.scheduleAll()}onExtraWarningEnd(){let e=this.wave,t=this.settings;if(!this.running||!e||!e.extra||e.extra.active||!t||e.endsAt===void 0)return;let n=this.deps.now(),r=e.extra,i=this.durationMs(r.kind,t);r.active=!0,r.activatedAt=n,e.endsAt+=i,e.nextReminderAt=n+s.reminderMs,this.lastAdded={kind:r.kind,addedMs:i,at:n},this.callbacks.onHazardJoined?.(r.kind,i),this.scheduleAll()}onWaveEnd(){let e=this.wave;if(!this.running||!e||e.phase!==`danger`||!this.settings)return;let t=this.deps.now();if(e.endsAt!==void 0&&t<e.endsAt){this.scheduleAll();return}let n=[e.firstKind];e.extra?.active&&n.push(e.extra.kind);let r=this.signalActive;this.wave=null,this.signalActive=!1,this.lastAdded=null,this.lastCleared={kinds:n,at:t},this.nextHazardAt=t+this.pickDelayMs(this.settings),r&&this.callbacks.onSignalStop?.(),this.callbacks.onCleared?.(n),this.scheduleAll()}durationMs(e,t){return(e===`lava`?t.lavaDurationSec:t.rocksDurationSec)*1e3}pickDelayMs(e){let t=e.intervalMinSec*1e3,n=e.intervalMaxSec*1e3;return Math.round(t+v(this.deps.random())*(n-t))}},b={lava:{name:`Пол — это лава`,title:`Пол — это лава!`,shortRule:`Заберись на диван, стул или кровать — на любую поверхность, кроме пола.`,warningInstruction:`Скорее заберись на диван, стул, кровать — на любую поверхность, кроме пола!`,cardTitle:`Оставайся наверху`,activeKicker:`Не спускайся, пока Алиса не скажет, что всё позади.`,activeInstruction:`Не касайся пола! Оставайся на диване, стуле или кровати.`,clearedLead:`Пол больше не лава. Можно слезть на пол и продолжить играть!`,clearedShort:`Пол больше не лава`,voiceWarning:`Пол — это лава, через пять, четыре, три, два, один.`},rocks:{name:`С неба сыпятся камни`,title:`С неба сыпятся камни!`,shortRule:`Схвати подушку, книгу или любую вещь и накрой голову.`,warningInstruction:`Скорее хватай подушку, книгу или любую вещь и накрывай голову!`,cardTitle:`Голова накрыта?`,activeKicker:`Не опускай руки, пока Алиса не скажет, что всё позади.`,activeInstruction:`Держи голову накрытой — подушкой, книгой или любой вещью.`,clearedLead:`Камни больше не падают. Можно опустить руки и продолжить играть!`,clearedShort:`Камни больше не падают`,voiceWarning:`С неба сыпятся камни, через пять, четыре, три, два, один.`}},ee=`Две опасности сразу!`,te=`Пол больше не лава, и камни больше не падают. Можно двигаться дальше!`;function x(e){let t=Math.abs(Math.trunc(e)),n=t%10,r=t%100;return n===1&&r!==11?`секунда`:n>=2&&n<=4&&(r<12||r>14)?`секунды`:`секунд`}function S(e,t){return e===t?`${e} ${x(e)}`:`${e}–${t} секунд`}function C(){return`<span class="wave-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>`}function ne(){return`
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/>
    </svg>`}function w(){return`
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 9.2h3.4L12 5.5a.8.8 0 0 1 1.3.62v11.76a.8.8 0 0 1-1.3.62l-4.6-3.7H4a1 1 0 0 1-1-1v-3.6a1 1 0 0 1 1-1Z" fill="currentColor"/>
      <path d="M16 9c1.1 1.6 1.1 4.4 0 6M18.8 6.2c2.8 3.2 2.8 8.4 0 11.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>`}function re(){return`
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <path d="M29 5c1.8 8 13 12.5 13 25.4A14.5 14.5 0 0 1 27.6 45 14.1 14.1 0 0 1 13.5 30.8c0-5.2 2.7-8.6 6.2-12.8 2.2 3.1 3.4 5.4 3.4 8.5C25.3 19.6 26.1 11 29 5Z" fill="#ff6b3d" stroke="#173b30" stroke-width="3.4" stroke-linejoin="round"/>
      <path d="M28.5 24.5c1.5 4.2 5.5 6 5.5 11a5.7 5.7 0 1 1-11.4 0c0-3.1 2-5 3.6-7.6.6 1.3 1.1 2 2 2.8.1-2-.5-3.8.3-6.2Z" fill="#ffd95a" stroke="#173b30" stroke-width="2.8" stroke-linejoin="round"/>
    </svg>`}function ie(){return`
    <svg viewBox="0 0 56 56" aria-hidden="true" focusable="false">
      <path d="M10 20.5c0-5.7 4.4-10.2 10.1-10.2 3.3-5.2 12.9-5.6 16.5.6 6.3.3 10.6 4.2 10.6 9.6 0 2.3-1 4.2-2.8 5.4H12.8c-2-1.3-2.8-3.1-2.8-5.4Z" fill="#d9f1ff" stroke="#173b30" stroke-width="3.3" stroke-linejoin="round"/>
      <path d="m15.5 29.6 8.6 1.4 3.1 10.3-9.4 4.4-6.6-7 4.3-9.1Z" fill="#ffb84d" stroke="#173b30" stroke-width="3.1" stroke-linejoin="round"/>
      <path d="m37.7 28.7 9 4.7-2.2 10.1-10.2 1.4-3.5-9.5 6.9-6.7Z" fill="#ffd95a" stroke="#173b30" stroke-width="3.1" stroke-linejoin="round"/>
      <path d="m27.1 42.4 4.3 3.4-2.4 5.4-6.5-1.1 4.6-7.7Z" fill="#ff8950" stroke="#173b30" stroke-width="2.8" stroke-linejoin="round"/>
    </svg>`}function T(e){return`
    <svg class="art art--${e}" viewBox="0 0 560 430" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lavaBody" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffc054"/>
          <stop offset=".52" stop-color="#ff874b"/>
          <stop offset="1" stop-color="#f65b45"/>
        </linearGradient>
        <linearGradient id="artSun" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff1ae"/>
          <stop offset="1" stop-color="#ffd85e"/>
        </linearGradient>
      </defs>

      <ellipse cx="252" cy="392" rx="194" ry="21" fill="#103c2f" opacity=".17"/>

      <g class="art__scene">
        <circle cx="252" cy="210" r="170" fill="url(#artSun)" stroke="#17372e" stroke-width="7"/>
        <circle cx="252" cy="210" r="145" fill="none" stroke="#17372e" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 15" opacity=".23"/>

        <g class="art__sparks">
          <path class="art__spark art__spark--1" d="M104 95c2 12 8 18 20 20-12 2-18 8-20 20-2-12-8-18-20-20 12-2 18-8 20-20Z" fill="#ff6b4a" stroke="#17372e" stroke-width="4" stroke-linejoin="round"/>
          <path class="art__spark art__spark--2" d="M470 220c1.5 9 6 13.5 15 15-9 1.5-13.5 6-15 15-1.5-9-6-13.5-15-15 9-1.5 13.5-6 15-15Z" fill="#fff8e8" stroke="#17372e" stroke-width="3.5" stroke-linejoin="round"/>
          <path class="art__spark art__spark--3" d="M369 90c1.6 10 6.4 14.8 16.4 16.4-10 1.6-14.8 6.4-16.4 16.4-1.6-10-6.4-14.8-16.4-16.4 10-1.6 14.8-6.4 16.4-16.4Z" fill="#fff8e8" stroke="#17372e" stroke-width="3.5" stroke-linejoin="round"/>
          <circle cx="88" cy="266" r="8" fill="#17372e" opacity=".85"/>
          <circle cx="435" cy="330" r="7" fill="#ff6b4a" stroke="#17372e" stroke-width="3.5"/>
          <circle cx="100" cy="172" r="6" fill="#fff8e8" stroke="#17372e" stroke-width="3.5"/>
        </g>

        ${e===`listening`?`
        <g class="art__waves" aria-hidden="true">
          <path class="art__wave art__wave--1" d="M447 164c22 25 22 67 0 92"/>
          <path class="art__wave art__wave--2" d="M478 146c33 38 33 98 0 136"/>
          <path class="art__wave art__wave--3" d="M509 129c44 51 44 130 0 181"/>
        </g>`:``}

        <g class="art__cushion">
          <path d="M107 326c-9-13-2-25 16-29 9-19 28-22 44-14l165-1c19-9 38-5 47 14 20 4 27 17 18 32l-8 26c-7 19-27 25-49 20-73 12-158 12-226 1-26 6-48-4-53-25Z" fill="#55cdb8" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M150 334c68 12 138 12 204 1" fill="none" stroke="#9aefdb" stroke-width="7" stroke-linecap="round" opacity=".75"/>
          <circle cx="118" cy="347" r="9" fill="#ffd95a" stroke="#17372e" stroke-width="4"/>
          <circle cx="386" cy="347" r="9" fill="#ffd95a" stroke="#17372e" stroke-width="4"/>
        </g>

        <g class="art__creature">
          <path d="M250 150c-15-24-5-50 1-72 5-18 12-29 17-38 16 22 29 38 26 61 7 13 7 32-4 49Z" fill="#ffd95a" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M257 138c-5-14 0-26 7-39 7 15 11 25 6 39Z" fill="#ff6b4a"/>

          <path d="M118 286c-21-29-14-71 18-95 8-54 60-92 114-64 53-28 108 10 115 64 33 24 39 67 18 95 6 37-35 57-80 43-27 17-80 17-108 0-43 14-83-6-77-43Z" fill="url(#lavaBody)" stroke="#17372e" stroke-width="8" stroke-linejoin="round"/>
          <path d="M144 205c9-25 29-40 55-43" fill="none" stroke="#ffe384" stroke-width="10" stroke-linecap="round" opacity=".85"/>
          <path d="M141 305c32 22 186 22 224-3" fill="none" stroke="#d43f35" stroke-width="8" stroke-linecap="round" opacity=".28"/>

          <circle cx="155" cy="255" r="15" fill="#ff9f86" opacity=".58"/>
          <circle cx="345" cy="255" r="15" fill="#ff9f86" opacity=".58"/>

          ${e===`sleeping`?`
        <g class="art__face art__face--sleeping">
          <path d="M169 224c13 18 35 18 48 0" class="art__line"/>
          <path d="M283 224c13 18 35 18 48 0" class="art__line"/>
          <path d="M238 254c8 10 20 10 28 0" class="art__line art__line--small"/>
        </g>`:e===`listening`?`
        <g class="art__face art__face--listening">
          <ellipse cx="193" cy="224" rx="18" ry="22" fill="#17372e"/>
          <ellipse cx="307" cy="224" rx="18" ry="22" fill="#17372e"/>
          <circle cx="199" cy="216" r="6.5" fill="#fff8e8"/>
          <circle cx="313" cy="216" r="6.5" fill="#fff8e8"/>
          <circle cx="187" cy="232" r="2.7" fill="#fff8e8" opacity=".75"/>
          <circle cx="301" cy="232" r="2.7" fill="#fff8e8" opacity=".75"/>
          <ellipse cx="250" cy="263" rx="10" ry="12" fill="#17372e"/>
        </g>`:`
        <g class="art__face art__face--happy">
          <path d="M169 233c12-20 37-20 49 0" class="art__line"/>
          <path d="M282 233c12-20 37-20 49 0" class="art__line"/>
          <path d="M223 250c8 28 47 28 55 0Z" fill="#17372e" stroke="#17372e" stroke-width="7" stroke-linejoin="round"/>
          <path d="M242 275c7 5 17 5 24 0" fill="none" stroke="#ff9d8a" stroke-width="7" stroke-linecap="round"/>
        </g>`}
        </g>

        ${e===`sleeping`?`
        <g class="art__zzz" aria-hidden="true">
          <text class="art__z art__z--1" x="388" y="98">z</text>
          <text class="art__z art__z--2" x="421" y="73">z</text>
          <text class="art__z art__z--3" x="448" y="46">z</text>
        </g>`:``}
      </g>
    </svg>`}function E(e){return e===`lava`?re():ie()}function ae(e){return e===b.lava.title?`Пол — это<br />лава!`:e}function D(e){let t=b[e];return`
    <article class="rule-card rule-card--${e}">
      <div class="rule-card__icon">${E(e)}</div>
      <div class="rule-card__body">
        <span class="rule-card__tag">Если Алиса скажет</span>
        <h2 class="rule-card__title">${t.title}</h2>
        <p class="rule-card__text">${t.shortRule}</p>
      </div>
    </article>`}function O(){return`
    <div class="rules-grid" role="group" aria-label="Правила игры">
      ${D(`lava`)}
      ${D(`rocks`)}
    </div>`}function k(){return`
    <p class="stage__safety">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3 4.8 5.8v5.7c0 4.4 3 8.2 7.2 9.5 4.2-1.3 7.2-5.1 7.2-9.5V5.8L12 3Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8.8 11.8 2.2 2.2 4.2-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      <span>Играйте под присмотром взрослого. Уберите хрупкие и острые предметы подальше.</span>
    </p>`}function oe(e){return`
    <div class="stage__inner stage__inner--start">
      <div class="hero hero--start">
        <div class="hero__copy">
          <p class="eyebrow">
            <span class="eyebrow__spark">
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 2.5c.7 5.4 3.6 8.3 9 9-5.4.7-8.3 3.6-9 9-.7-5.4-3.6-8.3-9-9 5.4-.7 8.3-3.6 9-9Z" fill="currentColor"/>
    </svg></span>
            Голосовая игра для детей 3–7 лет
          </p>
          <h1 class="hero__title" id="startTitle">Пол — это<br /><span class="marker">лава!</span></h1>
          <p class="hero__lead">Игрушечный зумер позовёт, а Алиса предупредит об опасности. Слушай сигнал и голос, быстро прячься — и не трогай пол, пока всё не стихнет.</p>
          <div class="hero__actions">
            <button id="startButton" type="button" class="btn btn--primary btn--xl" data-action="start">
              <span class="btn__spinner" aria-hidden="true"></span>
              <span class="btn__icon">
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M8 5.4v13.2a1 1 0 0 0 1.55.83l9.1-6.6a1 1 0 0 0 0-1.66l-9.1-6.6A1 1 0 0 0 8 5.4Z" fill="currentColor"/>
    </svg></span>
              <span class="btn__label">Начать игру</span>
            </button>
            <p class="hero__hint" id="firstHazardHint">Первая опасность — не сразу, а через ${S(e.intervalMinSec,e.intervalMaxSec)}. Включите звук.</p>
          </div>
          <p class="hero__error" id="startError" role="alert" hidden></p>
          <ul class="quick-facts" aria-label="Что важно знать">
            <li class="quick-fact"><b>2 сек</b><span>сигнал-зумер перед предупреждением</span></li>
            <li class="quick-fact"><b>5 сек</b><span>на подготовку</span></li>
            <li class="quick-fact"><b>3 сек</b><span>между напоминаниями «Опасность!»</span></li>
            <li class="quick-fact"><b>Алиса</b><span>подскажет голосом</span></li>
          </ul>
        </div>
        <div class="hero__art" aria-hidden="true">
          ${T(`sleeping`)}
          <span class="art-caption">Тс-с-с… пол спит</span>
        </div>
      </div>
      ${O()}
      ${k()}
    </div>`}function se(e,t){let n=e.lastCleared;if(n!==null&&t-n.at<s.clearedBannerMs&&n){let e=function(e){return e.length>=2?{lead:te,art:`happy`,caption:`Ура! Ты справился!`}:{lead:b[e[0]??`lava`].clearedLead,art:`happy`,caption:`Ура! Ты справился!`}}(n.kinds);return`
      <div class="stage__inner stage__inner--calm">
        <div class="hero hero--calm">
          <div class="hero__copy">
            <p class="status-pill status-pill--safe"><span class="status-pill__dot"></span>Можно выдохнуть</p>
            <h1 class="hero__title hero__title--calm" id="calmTitle">Опасность <span class="marker marker--soft">миновала!</span></h1>
            <p class="hero__lead">${e.lead}</p>
            <p class="calm-note">Слушай сигнал и Алису — следующая опасность уже ждёт своего часа.</p>
            <div class="listen-callout">
              ${C()}
              <span>Алиса на связи</span>
            </div>
          </div>
          <div class="hero__art" aria-hidden="true">
            ${T(e.art)}
            <span class="art-caption">${e.caption}</span>
          </div>
        </div>
        ${O()}
        ${k()}
      </div>`}return`
    <div class="stage__inner stage__inner--calm">
      <div class="hero hero--calm">
        <div class="hero__copy">
          <p class="status-pill status-pill--safe"><span class="status-pill__dot"></span>Сейчас безопасно</p>
          <h1 class="hero__title hero__title--calm" id="calmTitle">Всё <span class="marker">спокойно</span></h1>
          <p class="hero__lead">Можно играть и веселиться. Но не расслабляйся: скоро может прозвучать сигнал, а за ним — голос Алисы!</p>
          <div class="listen-callout">
            ${C()}
            <span>Слушай сигнал и голос Алисы</span>
          </div>
        </div>
        <div class="hero__art" aria-hidden="true">
          ${T(`listening`)}
          <span class="art-caption">Слушаю…</span>
        </div>
      </div>
      ${O()}
      ${k()}
    </div>`}function ce(e,t){let n=e.hazards.find(e=>e.state===`warning`);if(!n)return``;let r=b[n.kind],i=Math.min(5,Math.max(1,Math.ceil(((n.warningEndsAt??t)-t)/1e3)));return`
    <div class="alert-board alert-board--warning alert-board--${n.kind}">
      <div class="alert-board__stripes" aria-hidden="true"></div>
      <div class="alert-board__top">
        <span class="status-badge status-badge--danger"><span class="status-badge__dot"></span>Приготовься!</span>
        <span class="voice-chip">${w()}<span>Алиса предупреждает</span></span>
      </div>
      <div class="warning-grid">
        <div class="warning-copy">
          <p class="alert-kicker">Успей подготовиться!</p>
          <h1 class="alert-title" id="alertTitle">${ae(r.title)}</h1>
          <p class="alert-instruction">${r.warningInstruction}</p>
        </div>
        <div class="countdown-dial" role="img" aria-label="Осталось ${i} ${x(i)}">
          <svg class="countdown-dial__ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle class="ring-bg" cx="100" cy="100" r="86"/>
            <circle class="ring-fg" data-countdown-ring cx="100" cy="100" r="86" pathLength="100" transform="rotate(-90 100 100)"/>
          </svg>
          <div class="countdown-dial__content">
            <span class="countdown-dial__label">Успей!</span>
            <span class="countdown-dial__number" data-countdown-number>${i}</span>
            <span class="countdown-dial__unit" data-countdown-unit>${x(i)}</span>
          </div>
        </div>
      </div>
      <div class="alert-board__footer">
        ${C()}
        <span>«${r.voiceWarning}»</span>
      </div>
    </div>`}function le(e,t){let n=e.hazards.filter(e=>e.state===`active`),r=e.hazards.find(e=>e.state===`warning`)??null,i=n.map(e=>e.kind),a=i.length>=2,o=i[0]??`lava`,c=a?ee:b[o].title,l=a?`Держись! Теперь отбой прозвучит для обеих сразу.`:b[o].activeKicker,u=Math.max(0,(e.endsAt??t)-t),d=Math.max(0,Math.ceil(u/1e3)),f=n.reduce((t,n)=>{let r=e.settings;return r?t+(n.kind===`lava`?r.lavaDurationSec:r.rocksDurationSec)*1e3:t},0),p=f>0?Math.min(1,Math.max(0,u/f)):0,m=e.lastAdded,h=m!==null&&t>=m.at&&t-m.at<s.addedBannerMs,g=r?Math.max(1,Math.ceil(((r.warningEndsAt??t)-t)/1e3)):null,_=[...n.map(e=>function(e,t){let n=b[e];return`
    <article class="hazard-card hazard-card--${e}" data-hazard-active="${e}">
      <span class="hazard-card__icon">${E(e)}</span>
      <div class="hazard-card__body">
        <span class="hazard-card__name">${n.name}${t?` · добавилась`:``}</span>
        <h2>${n.cardTitle}</h2>
        <p>${n.activeInstruction}</p>
      </div>
    </article>`}(e.kind,!!e.added)),...r&&g!==null?[function(e,t){let n=b[e];return`
    <article class="hazard-card hazard-card--incoming hazard-card--${e}" data-hazard-pending="${e}">
      <span class="hazard-card__icon">${E(e)}</span>
      <div class="hazard-card__body">
        <span class="hazard-card__name">Новое испытание!</span>
        <h2>${n.title}</h2>
        <p>${n.warningInstruction}</p>
      </div>
      <div class="mini-countdown" aria-hidden="true">
        <span class="mini-countdown__number" data-countdown-number>${t}</span>
        <span class="mini-countdown__unit" data-countdown-unit>${x(t)}</span>
      </div>
    </article>`}(r.kind,g)]:[]].join(``);return`
    <div class="alert-board alert-board--danger">
      <div class="alert-board__stripes" aria-hidden="true"></div>
      <div class="alert-board__top">
        <span class="status-badge status-badge--danger"><span class="status-badge__dot status-badge__dot--pulse"></span>Опасность!</span>
        <span class="voice-chip">${w()}<span>Алиса на связи</span></span>
      </div>
      <div class="danger-heading">
        <p class="alert-kicker">${l}</p>
        <h1 class="alert-title" id="alertTitle">${ae(c)}</h1>
      </div>
      <div class="hazard-cards">
        ${_}
      </div>
      <div class="danger-timer" aria-hidden="true">
        <div class="danger-timer__top">
          <span class="danger-timer__label">Опасность закончится через</span>
          <span class="added-badge" data-added-banner ${h?``:`hidden`}>${m?function(e){let t=Math.max(0,Math.round(e/1e3));return`+${t} ${x(t)}`}(m.addedMs):``}</span>
        </div>
        <div class="danger-timer__value">
          <span class="danger-timer__number" data-timer-number>${d}</span>
          <span class="danger-timer__unit" data-timer-unit>${x(d)}</span>
        </div>
        <div class="danger-timer__track"><div class="danger-timer__fill" data-timer-bar style="transform:scaleX(${p.toFixed(4)})"></div></div>
      </div>
      <div class="alert-board__footer">
        ${C()}
        <span>${r?`Новая опасность! Слушай Алису — она называет её и ведёт отсчёт.`:`Алиса повторяет «Опасность!» каждые 3 секунды`}</span>
      </div>
    </div>`}function n(e){let t=document.querySelector(e);if(!t)throw Error(`Не найден элемент ${e}`);return t}var A=[];function j(e,t={}){A.push({type:e,at:performance.now(),...t}),A.length>600&&A.splice(0,A.length-600)}var M=n(`#app`),de=n(`#topbar`),N=n(`#stage`),P=n(`#setupPanel`),F=n(`#sessionPanel`),et=n(`#liveRegion`),tt=document.querySelector(`#themeColor`),I=function(){try{return window.localStorage}catch{return null}}(),L=function(e){if(!e)return{...u};try{let t=e.getItem(l);if(!t)return{...u};let n=JSON.parse(t);if(!n||typeof n!=`object`||Array.isArray(n))return{...u};let r={...u};for(let e of d)typeof n[e]==`number`&&(r[e]=n[e]);return m(r)?r:{...u}}catch{return{...u}}}(I),nt={},R=!1,z=!1,B=!1,V=null,rt=``,it=``,at=``,H=``,U=new e({baseUrl:`/danger/`,onSpeakingChange:e=>function(e){q(),W.isRunning()||R||(e?(B=!0,X(`Алиса говорит…`,`speaking`)):B&&(B=!1,X(`Голос Алисы готов. Проверьте громкость.`,`ok`)))}(e)}),W=new t({},{onSignalStart:()=>(j(`signal-start`),U.startSignal(),void 0),onSignalStop:()=>(j(`signal-stop`),U.stopSignal(),void 0),onWarning:(e,t)=>function(e,t){let n=b[e];G(e===`lava`?`lava-warning`:`rocks-warning`),K(`${t?`Новое испытание! `:`Внимание! `}${n.title} ${n.warningInstruction}`)}(e,t),onDangerStarted:e=>function(e){G(`danger`);let t=b[e];K(`Опасность! ${t.activeKicker} ${t.activeInstruction}`)}(e),onHazardJoined:(e,t)=>function(e,t){let n=b[e],r=Math.max(0,Math.round(t/1e3));G(`danger`),K(`Опасность! ${ee} ${n.name}. Добавлено ${r} ${x(r)}. Теперь отбой прозвучит для обеих опасностей сразу.`)}(e,t),onDangerReminder:()=>(G(`danger`),void 0),onCleared:e=>function(e){let t,n;if(e.length>=2)t=`clear-both`,n=te;else{let r=e[0]??`lava`;t=r===`lava`?`clear-lava`:`clear-rocks`,n=b[r].clearedLead}G(t),K(`Опасность миновала! ${n}`)}(e),onStopped:()=>(j(`stopped`),B=!1,U.stopAll(),function(){let e=V;V=null,e&&e.release().catch(()=>void 0),Z()}(),K(`Игра остановлена. Можно продолжать свои дела.`),U.isLoaded&&X(`Голос Алисы готов. Можно начинать снова.`,`ok`),void 0)});function G(e){j(`voice-cue`,{clip:e,text:o[e].text}),U.play(e)}function K(e){j(`announce`,{text:e}),et.textContent=e}function q(){let e=document.querySelector(`#voicePill`),t=document.querySelector(`#voicePillText`);if(!e||!t)return;let n=`Голос Алисы`;U.speaking?n=`Алиса говорит`:z?n=`Готовим звук…`:U.isLoaded&&(n=`Голос Алисы готов`),n!==it&&(it=n,e.dataset.speaking=String(U.speaking),e.dataset.busy=String(!U.speaking&&z),t.textContent=n)}function J(e){return P.querySelector(`[data-setting="${e}"]`)}function ot(){let e=e=>{let t=J(e);return t?t.valueAsNumber:NaN};return{intervalMinSec:e(`intervalMinSec`),intervalMaxSec:e(`intervalMaxSec`),lavaDurationSec:e(`lavaDurationSec`),rocksDurationSec:e(`rocksDurationSec`),overlapChancePercent:e(`overlapChancePercent`)}}function Y(e){nt=e;for(let t of d){let n=J(t),r=P.querySelector(`[data-error-for="${t}"]`),i=e[t];r&&(r.hidden=!i,r.textContent=i??``),n&&(i?(n.setAttribute(`aria-invalid`,`true`),n.closest(`.number-input`)?.classList.add(`is-invalid`)):(n.removeAttribute(`aria-invalid`),n.closest(`.number-input`)?.classList.remove(`is-invalid`)))}let t=Object.keys(e).length>0,n=document.querySelector(`#formError`);n&&(n.hidden=!t);let r=document.querySelector(`#startButton`);r&&!R&&(r.disabled=t)}function st(){let e=document.querySelector(`#startError`);e&&(e.hidden=!0,e.textContent=``)}function ct(e){let t=document.querySelector(`#startError`);t&&(t.hidden=!1,t.textContent=e)}function lt(){let e=document.querySelector(`#firstHazardHint`);e&&(e.textContent=`Первая опасность — не сразу, а через ${S(L.intervalMinSec,L.intervalMaxSec)}. Включите звук.`)}function ut(e){P.querySelectorAll(`input, button`).forEach(t=>{t.disabled=e})}function dt(e){let t=document.querySelector(`#startButton`);if(!t)return;t.classList.toggle(`is-loading`,e),t.disabled=e||Object.keys(nt).length>0,t.setAttribute(`aria-busy`,e?`true`:`false`);let n=t.querySelector(`.btn__label`);n&&(n.textContent=e?`Готовим звук…`:`Начать игру`)}function X(e,t){let n=document.querySelector(`#setupVoiceStatus`);n&&(H=e,n.textContent=e,n.dataset.tone=t)}async function en(){if(R||W.isRunning())return;let e=ot(),t=p(e);Y(t);let n=function(e){return d.find(t=>!!e[t])??null}(t);if(n)J(n)?.focus();else{L=e,h(I,L),z=R=!0,st(),ut(!0),dt(!0),q(),X(`Загружаем голос и сигнал…`,`loading`),j(`start-requested`);try{if(await U.unlockAndLoad(),!R)return;an(L),W.start(L),j(`started`,{settings:L}),X(`Голос Алисы готов.`,`ok`),K(`Игра началась. Первая опасность начнётся не сразу.`),rn()}catch(e){j(`start-failed`,{message:String(e)}),ct(`Не получилось включить голос и сигнал. Проверьте, что звук устройства включён, и попробуйте ещё раз.`),X(`Не удалось загрузить звук. Попробуйте ещё раз.`,`error`)}finally{z=R=!1,ut(!1),dt(!1),q(),$()}}}async function tn(){if(!(R||z||W.isRunning())){z=!0,q(),X(`Загружаем голос Алисы…`,`loading`);try{await U.unlockAndLoad(),z=!1,q(),B=!0,X(`Алиса говорит…`,`speaking`),G(`lava-warning`)}catch(e){z=!1,j(`voice-test-failed`,{message:String(e)}),X(`Не удалось включить голос. Проверьте громкость и попробуйте ещё раз.`,`error`)}finally{z=!1,q()}}}function nn(){W.isRunning()&&(W.stop(),$(),window.setTimeout(()=>{W.isRunning()||lt()},0))}function Z(){let e=document.querySelector(`#wakeNote`);e&&(e.hidden=V===null)}async function rn(){if(!V&&W.isRunning()&&`wakeLock`in navigator){try{let e=await navigator.wakeLock.request(`screen`);if(!W.isRunning()){await e.release().catch(()=>void 0);return}V=e,e.addEventListener(`release`,()=>{V===e&&(V=null,Z())}),j(`wake-lock`,{acquired:!0})}catch(e){j(`wake-lock-failed`,{message:String(e)})}Z()}}function an(e){var t;F.innerHTML=`
    <div class="session-live"><span class="session-live__dot"></span>Игра идёт</div>
    <h2 id="sessionTitle">Алиса на посту</h2>
    <p class="session-lead">Слушай сигнал и голос Алисы, поглядывай на цвет экрана: зелёный — можно играть, красный — пора прятаться.</p>
    <p class="wake-note" id="wakeNote" hidden>Экран не погаснет, пока идёт игра.</p>
    <div class="session-facts">
      <div class="fact">
        <span class="fact__label">Следующая опасность</span>
        <span class="fact__value">По таймеру</span>
        <span class="fact__hint">Случайная пауза ${S(e.intervalMinSec,e.intervalMaxSec)} после отбоя. Первая — не сразу.</span>
      </div>
      <div class="fact">
        <span class="fact__label">Пол — это лава</span>
        <span class="fact__value">${e.lavaDurationSec} ${x(e.lavaDurationSec)}</span>
        <span class="fact__hint">после 5 секунд на подготовку</span>
      </div>
      <div class="fact">
        <span class="fact__label">Звуковой сигнал</span>
        <span class="fact__value">Игрушечный зумер</span>
        <span class="fact__hint">За 2 секунды до предупреждения. Звучит всю опасность и выключается при отбое. При наложении остаётся один.</span>
      </div>
      <div class="fact">
        <span class="fact__label">С неба сыпятся камни</span>
        <span class="fact__value">${e.rocksDurationSec} ${x(e.rocksDurationSec)}</span>
        <span class="fact__hint">после 5 секунд на подготовку</span>
      </div>
      <div class="fact">
        <span class="fact__label">Вторая опасность</span>
        <span class="fact__value">${(t=e.overlapChancePercent)===0?`Выключено`:t===100?`Всегда`:t<=30?`Редко`:t<=60?`Иногда`:`Часто`}</span>
        <span class="fact__hint">Вероятность ${e.overlapChancePercent}% · вторая добавит время, отбой — для обеих.</span>
      </div>
    </div>
    <div class="session-controls">
      <button id="sessionStopButton" type="button" class="btn btn--stop-panel" data-action="stop">${ne()}<span>Завершить игру</span></button>
      <p class="safety-note">Взрослым: уберите хрупкие и острые предметы, играйте под присмотром.</p>
    </div>`,Z()}function Q(e,t){let n=Math.max(0,(e??t)-t);return{seconds:Math.min(5,Math.max(1,Math.ceil(n/1e3))),ratio:Math.min(1,Math.max(0,n/s.countdownMs))}}function on(e,t){N.querySelectorAll(`[data-countdown-number]`).forEach(t=>{let n=String(e);t.textContent!==n&&(t.textContent=n)}),N.querySelectorAll(`[data-countdown-unit]`).forEach(t=>{let n=x(e);t.textContent!==n&&(t.textContent=n)}),N.querySelectorAll(`[data-countdown-ring]`).forEach(e=>{e.style.strokeDashoffset=(100*(1-t)).toFixed(2)});let n=N.querySelector(`.countdown-dial`);n&&n.dataset.seconds!==String(e)&&(n.dataset.seconds=String(e),n.setAttribute(`aria-label`,`Осталось ${e} ${x(e)}`))}function $(e=!1){let t=performance.now(),n=W.getSnapshot(t),r=n.status,i=r===`warning`||r===`danger`?`danger`:`safe`;M.dataset.status!==r&&(M.dataset.status=r),function(e){M.dataset.tone!==e&&(M.dataset.tone=e),at!==e&&(at=e,tt?.setAttribute(`content`,e===`danger`?`#c62828`:`#43cb95`))}(i);let a=r!==`stopped`,o=document.querySelector(`#headerStopButton`);o&&(o.hidden=!a),P.hidden=a,F.hidden=!a;let c=function(e,t,n){switch(e.status){case`stopped`:return`stopped`;case`calm`:{let n=e.lastCleared;return n!==null&&t-n.at<s.clearedBannerMs&&n?`cleared:${n.kinds.join(`+`)}`:`calm`}case`warning`:return`warning:${e.hazards.find(e=>e.state===`warning`)?.kind??`none`}`;case`danger`:return`danger:${e.hazards.filter(e=>e.state===`active`).map(e=>e.kind).join(`+`)}:pending=${e.hazards.find(e=>e.state===`warning`)?.kind??`-`}:added=${e.lastAdded?.at??`-`}`}}(n,t,L);(e||c!==rt)&&(N.innerHTML=function(e,t,n){switch(e.status){case`stopped`:return oe(n);case`calm`:return se(e,t);case`warning`:return ce(e,t);case`danger`:return le(e,t)}}(n,t,L),N.dataset.view=r,rt=c),a&&function(e,t){if(e.status===`warning`){let{seconds:n,ratio:r}=Q(e.hazards.find(e=>e.state===`warning`)?.warningEndsAt,t);on(n,r)}else if(e.status===`danger`){let n=e.hazards.find(e=>e.state===`warning`);if(n&&n.warningEndsAt!==void 0){let{seconds:e,ratio:r}=Q(n.warningEndsAt,t);on(e,r)}(function(e,t){let n=e.endsAt;if(n===null)return;let r=Math.max(0,n-t),i=Math.max(0,Math.ceil(r/1e3)),a=N.querySelector(`[data-timer-number]`),o=N.querySelector(`[data-timer-unit]`),c=N.querySelector(`[data-timer-bar]`);if(a&&a.textContent!==String(i)&&(a.textContent=String(i)),o){let e=x(i);o.textContent!==e&&(o.textContent=e)}if(c&&e.settings){let t=e.settings,n=e.hazards.filter(e=>e.state===`active`).reduce((e,n)=>e+(n.kind===`lava`?t.lavaDurationSec:t.rocksDurationSec)*1e3,0),i=n>0?Math.min(1,Math.max(0,r/n)):0;c.style.transform=`scaleX(${i.toFixed(4)})`}let l=N.querySelector(`[data-added-banner]`);if(l){let n=e.lastAdded,r=n!==null&&t>=n.at&&t-n.at<s.addedBannerMs;l.hidden===r&&(l.hidden=!r)}})(e,t)}}(n,t)}{de.innerHTML=`
    <div class="topbar__inner">
      <div class="brand">
        <span class="brand__mark">
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect x="1.5" y="1.5" width="45" height="45" rx="15" fill="#153a2f"/>
      <path d="M25 8c1.7 5.3 8.2 8 8.2 15.6A9.8 9.8 0 0 1 23.5 33.6 9.7 9.7 0 0 1 13.8 24c0-4.3 2.4-7.2 5-10.2 1.7 2.4 2.6 4.1 2.6 6.4C23.6 17.2 23.1 12 25 8Z" fill="#ffd95a"/>
      <path d="M24 21.4c1.2 3 4.4 4.5 4.4 8.2a4.4 4.4 0 1 1-8.8 0c0-2.4 1.6-4 3-6 .4.9.8 1.5 1.4 2.1.1-1.5-.5-2.8 0-4.3Z" fill="#ff6b3d"/>
    </svg></span>
        <span class="brand__text">
          <span class="brand__name">Пол — это лава!</span>
          <span class="brand__sub">голосовая игра</span>
        </span>
      </div>
      <div class="topbar__actions">
        <div class="voice-pill" id="voicePill" data-speaking="false" aria-hidden="true">
          ${C()}
          <span id="voicePillText">Голос Алисы</span>
        </div>
        <button id="headerStopButton" class="btn btn--stop" type="button" data-action="stop" aria-label="Завершить игру" hidden>
          ${ne()}<span>Завершить</span>
        </button>
      </div>
    </div>`,P.innerHTML=function(e){let t=e.overlapChancePercent;return`
    <div class="panel__header">
      <span class="panel__icon">
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 7h6m4 0h6M4 17h2m4 0h10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="12" cy="7" r="2.3" fill="currentColor"/>
      <circle cx="8" cy="17" r="2.3" fill="currentColor"/>
    </svg></span>
      <div>
        <p class="panel__eyebrow">Подготовка</p>
        <h2 id="settingsTitle">Настройки игры</h2>
      </div>
    </div>
    <form id="settingsForm" class="settings-form" novalidate>
      <fieldset class="settings-group">
        <legend><span class="settings-step">1</span><span>Когда ждать опасность</span></legend>
        <p class="settings-hint" id="intervalHint">Случайная пауза до первой опасности и после каждого отбоя. Сразу после старта опасность не начнётся. Сигнал-зумер включается за 2 секунды до предупреждения.</p>
        <div class="range-fields">
          <div class="field">
            <label class="field__label" for="intervalMin">От</label>
            <div class="number-input">
              <input id="intervalMin" data-setting="intervalMinSec" name="intervalMinSec" type="number" inputmode="numeric" min="5" max="600" step="1" value="${e.intervalMinSec}" aria-describedby="error-intervalMinSec">
              <span class="number-input__unit" aria-hidden="true">сек</span>
            </div>
            <p class="field-error" id="error-intervalMinSec" data-error-for="intervalMinSec" hidden></p>
          </div>
          <span class="range-dash" aria-hidden="true">—</span>
          <div class="field">
            <label class="field__label" for="intervalMax">До</label>
            <div class="number-input">
              <input id="intervalMax" data-setting="intervalMaxSec" name="intervalMaxSec" type="number" inputmode="numeric" min="5" max="600" step="1" value="${e.intervalMaxSec}" aria-describedby="error-intervalMaxSec">
              <span class="number-input__unit" aria-hidden="true">сек</span>
            </div>
            <p class="field-error" id="error-intervalMaxSec" data-error-for="intervalMaxSec" hidden></p>
          </div>
        </div>
      </fieldset>

      <fieldset class="settings-group">
        <legend><span class="settings-step">2</span><span>Сколько длится опасность</span></legend>
        <p class="settings-hint">Точное время после слов «…два, один». Пятисекундный отсчёт в него не входит.</p>
        <div class="duration-list">
          <div class="duration-item">
            <div class="duration-row">
              <span class="duration-row__icon duration-row__icon--lava">${re()}</span>
              <label class="duration-row__name" for="lavaDuration">Пол — это лава</label>
              <div class="number-input number-input--compact">
                <input id="lavaDuration" data-setting="lavaDurationSec" name="lavaDurationSec" type="number" inputmode="numeric" min="8" max="300" step="1" value="${e.lavaDurationSec}" aria-describedby="error-lavaDurationSec">
                <span class="number-input__unit" aria-hidden="true">сек</span>
              </div>
            </div>
            <p class="field-error" id="error-lavaDurationSec" data-error-for="lavaDurationSec" hidden></p>
          </div>
          <div class="duration-item">
            <div class="duration-row">
              <span class="duration-row__icon duration-row__icon--rocks">${ie()}</span>
              <label class="duration-row__name" for="rocksDuration">С неба сыпятся камни</label>
              <div class="number-input number-input--compact">
                <input id="rocksDuration" data-setting="rocksDurationSec" name="rocksDurationSec" type="number" inputmode="numeric" min="8" max="300" step="1" value="${e.rocksDurationSec}" aria-describedby="error-rocksDurationSec">
                <span class="number-input__unit" aria-hidden="true">сек</span>
              </div>
            </div>
            <p class="field-error" id="error-rocksDurationSec" data-error-for="rocksDurationSec" hidden></p>
          </div>
        </div>
      </fieldset>

      <fieldset class="settings-group settings-group--overlap">
        <legend><span class="settings-step">3</span><span>Внезапное наложение</span></legend>
        <div class="overlap-head">
          <label for="overlapChance">Как часто вторая опасность присоединяется к первой</label>
          <output id="overlapOutput" for="overlapChance">${t}%</output>
        </div>
        <input id="overlapChance" data-setting="overlapChancePercent" name="overlapChancePercent" class="overlap-range" type="range" min="0" max="100" step="5" value="${t}" style="--range-progress:${t}%" aria-describedby="overlapHelp error-overlapChancePercent">
        <div class="overlap-scale" aria-hidden="true"><span>Никогда</span><span>Иногда</span><span>Всегда</span></div>
        <p class="settings-hint settings-hint--overlap" id="overlapHelp">Вторая опасность добавит свои секунды к общей. Отбой и выключение сигнала — сразу для обеих.</p>
        <p class="field-error" id="error-overlapChancePercent" data-error-for="overlapChancePercent" hidden></p>
      </fieldset>

      <p class="form-alert" id="formError" role="alert" hidden>Поправьте выделенные поля — и можно начинать.</p>

      <div class="panel__actions">
        <button id="testVoice" type="button" class="btn btn--ghost" data-action="test-voice">${w()}<span>Проверить голос Алисы</span></button>
        <p class="voice-status" id="setupVoiceStatus" role="status" aria-live="polite">Голос и сигнал включатся после нажатия «Начать игру».</p>
      </div>
      <button type="submit" class="sr-only" tabindex="-1" aria-hidden="true">Начать игру</button>
    </form>`}(L),an(L),function(){if(!new URLSearchParams(window.location.search).has(`debug`))return;let e=window;e.__lavaGame={getState:()=>({snapshot:W.getSnapshot(),now:performance.now(),log:A.map(e=>({...e})),voiceSpeaking:U.speaking,voiceLoaded:U.isLoaded,signalPlaying:U.signalPlaying,starting:R})}}(),document.addEventListener(`click`,function(e){let t=e.target;if(!(t instanceof Element))return;let n=t.closest(`[data-action]`);if(n&&!n.disabled)switch(n.dataset.action){case`start`:en();break;case`stop`:nn();break;case`test-voice`:tn()}}),P.addEventListener(`input`,e=>{e.target instanceof HTMLInputElement&&function(e){if(e.dataset.setting===`overlapChancePercent`){let t=document.querySelector(`#overlapOutput`);t&&(t.textContent=`${e.value}%`),e.style.setProperty(`--range-progress`,`${e.value}%`)}let t=ot(),n=p(t);Y(n),st(),Object.keys(n).length===0&&(L=t,h(I,L),lt())}(e.target)}),P.addEventListener(`submit`,e=>{e.preventDefault(),en()}),document.addEventListener(`visibilitychange`,()=>{document.visibilityState===`visible`&&W.isRunning()&&!V&&rn()}),window.addEventListener(`pagehide`,()=>{U.stopAll();let e=V;V=null,e&&e.release().catch(()=>void 0)}),q(),X(H||`Голос и сигнал включатся после нажатия «Начать игру».`,`idle`),Y(p(L)),U.prewarm(),$(!0);let e=()=>{$(),window.requestAnimationFrame(e)};window.requestAnimationFrame(e)}