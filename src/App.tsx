import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { ArrowDownToLine, ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, Flag, Globe2, History, Info, LockKeyhole, LogOut, Mic, Pause, Play, Plus, RefreshCw, RotateCcw, Search, Settings2, Trash2, User, X } from 'lucide-react';
import { MIN_TEMPO, MAX_TEMPO, genres, soundCategories as categoryOptions, type SoundCategory, type SoundView } from './model';
import { ApiError, beatService, healthService, profileService, serviceErrorMessage, soundService, type BeatOutput, type BeatSummary } from './services';
import { useSession } from './session';
import { clipAudioBlob, createPcmWavBlob, waveformFromBlob, waveformFromUrl } from './audio';
function Logo({to='/library',compact=false}:{to?:string;compact?:boolean}){return <Link to={to} className={`brand-logo ${compact?'compact':''}`} aria-label="Encore — home"><span className="brand-wordmark-art" aria-hidden="true"/></Link>;}
function Wave({values}:{values:number[]}){
  return <div className="wave" aria-hidden="true"><svg viewBox="0 0 240 64" preserveAspectRatio="none">{values.map((peak,i)=>{
    const height=4+Math.min(1,peak)*56;
    return <rect key={i} x={i*10+1.5} y={(64-height)/2} width="7" height={height} rx="0" className="wave-pill"/>;
  })}</svg></div>;
}
function Modal({title,children,onClose,className=''}:{title:string;children:ReactNode;onClose:()=>void;className?:string}) {
  const ref=useRef<HTMLDialogElement>(null); const titleId=useId();
  const backdropPressRef=useRef(false);
  const backdropReleaseRef=useRef(false);
  useEffect(()=>{const dialog=ref.current!;const old=document.activeElement as HTMLElement;dialog.showModal();return()=>{dialog.close();old?.focus();};},[]);
  return <dialog ref={ref} aria-labelledby={titleId} className={`modal ${className}`.trim()} onCancel={e=>{e.preventDefault();onClose();}} onPointerDown={e=>{backdropPressRef.current=e.target===e.currentTarget;backdropReleaseRef.current=false;}} onPointerUp={e=>{backdropReleaseRef.current=e.target===e.currentTarget;}} onPointerCancel={()=>{backdropPressRef.current=false;backdropReleaseRef.current=false;}} onClick={()=>{const backdropClick=backdropPressRef.current&&backdropReleaseRef.current;backdropPressRef.current=false;backdropReleaseRef.current=false;if(backdropClick)onClose();}}><div className="modal-heading"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={20}/></button></div>{children}</dialog>;
}
function InfoTip({label,text}:{label:string;text:string}) {
  const id=useId();
  const trigger=useRef<HTMLButtonElement>(null);
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState({left:0,top:0});
  const show=()=>{
    const rect=trigger.current?.getBoundingClientRect();
    if(rect){setPosition({left:Math.max(12,Math.min(rect.left,window.innerWidth-272)),top:rect.bottom});setOpen(true);}
  };
  return <span className="info-tip" onMouseEnter={show} onMouseLeave={()=>setOpen(false)} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();setOpen(false);}}}>
    <button ref={trigger} type="button" className="info-trigger" aria-label={`About ${label}`} aria-describedby={open?id:undefined} onFocus={show} onBlur={()=>setOpen(false)} onClick={event=>{event.preventDefault();event.stopPropagation();show();}}><Info size={16}/></button>
    {open&&<span id={id} role="tooltip" className="info-tooltip" style={position}>{text}</span>}
  </span>;
}
function PageHeader({title,description,children}:{title:string;description:string;children?:ReactNode}){return <div className="page-heading"><div className="section-heading"><h1>{title}</h1><InfoTip label={title} text={description}/></div>{children&&<div className="heading-actions">{children}</div>}</div>;}

export default function App() {
  return <><ApiHealthBanner/><Routes>
    <Route path="/login" element={<Login/>}/>
    <Route element={<RequireAccess/>}><Route element={<Shell/>}>
      <Route path="/library" element={<LibraryPage/>}/>
      <Route path="/parameters" element={<RequireSounds><Parameters/></RequireSounds>}/>
      <Route path="/beat" element={<RequireGeneratedBeat><BeatEditor/></RequireGeneratedBeat>}/>
      <Route path="/beats" element={<RequireMember><BeatsPage/></RequireMember>}/>
      <Route path="/how-to" element={<HowTo/>}/>
      <Route path="/profile" element={<RequireMember><Profile/></RequireMember>}/>
    </Route></Route>
    <Route path="*" element={<Navigate to="/login" replace/>}/>
  </Routes></>;
}
function ApiHealthBanner(){
  const [failed,setFailed]=useState(false);const [checking,setChecking]=useState(true);const [attempt,setAttempt]=useState(0);
  useEffect(()=>{const controller=new AbortController();healthService.get(controller.signal).then(()=>setFailed(false)).catch(reason=>{if(!(reason instanceof DOMException&&reason.name==='AbortError'))setFailed(true);}).finally(()=>setChecking(false));return()=>controller.abort();},[attempt]);
  if(!failed)return null;
  return <div className="api-health-banner" role="alert"><span>The Encore API is unavailable. Some actions will not work until it reconnects.</span><button className="button secondary" disabled={checking} onClick={()=>{setChecking(true);setAttempt(value=>value+1);}}><RefreshCw size={15}/>{checking?'Checking…':'Retry'}</button></div>;
}
function RequireAccess(){const {mode}=useSession();if(mode==='loading')return <main className="page"><p className="muted" role="status">Restoring your session…</p></main>;return mode==='signedOut'?<Navigate to="/login" replace/>:<Outlet/>;}
function RequireMember({children}:{children:ReactNode}){const {member}=useSession();return member?children:<Navigate to="/login" replace/>;}
function RequireSounds({children}:{children:ReactNode}){const {selectedSounds,soundCategories}=useSession();return selectedSounds.length&&selectedSounds.every(sound=>soundCategories[sound.id])?children:<Navigate to="/library" replace/>;}
function RequireGeneratedBeat({children}:{children:ReactNode}){const {generatedBeatId,member}=useSession();const {search}=useLocation();const requested=new URLSearchParams(search).get('id');if(member&&requested)return children;if(!generatedBeatId)return <Navigate to="/parameters" replace/>;return requested===generatedBeatId?children:<Navigate to={`/beat?id=${encodeURIComponent(generatedBeatId)}`} replace/>;}
function Login() {
  const [status,setStatus]=useState<'idle'|'loading'|'error'>('idle');
  const [error,setError]=useState('');
  const navigate=useNavigate();
  const {search}=useLocation();
  const requestedReturn=new URLSearchParams(search).get('returnTo')||'/library';
  const {mode,signIn:beginSignIn,enterGuest,consumeReturnTo}=useSession();
  useEffect(()=>{if(mode==='member')navigate(consumeReturnTo(),{replace:true});},[mode,navigate,consumeReturnTo]);
  const signIn=async()=>{setStatus('loading');setError('');try{await beginSignIn(requestedReturn.startsWith('/')?requestedReturn:'/library');}catch(reason){setError(serviceErrorMessage(reason));setStatus('error');}};
  const continueAsGuest=()=>{enterGuest();navigate('/library');};
  return <main className="login"><div className="login-brand"><Logo to="/login"/><h1>Build beats<br/>from everyday<br/><em>sounds.</em></h1></div>
    <div className="login-form"><div className="login-card"><h2>Sign in</h2>
      <button className="button google" onClick={signIn} disabled={status==='loading'}><span className="google-g">G</span>{status==='loading'?'Connecting…':'Continue with Google'}<ArrowRight size={18}/></button>
      <div className="login-divider"><span>or</span></div>
      <button className="button secondary guest-login" onClick={continueAsGuest}>Continue as guest<ArrowRight size={18}/></button>
      <p className="guest-note">Guests can build with community sounds. Private sounds, recording, reporting, Profile, and downloads require sign-in.</p>
      {error&&<p className="service-message error" role="alert">{error}</p>}
    </div></div>
  </main>;
}
function Workflow() {
  const {pathname}=useLocation();
  const navigate=useNavigate();
  const {selectedSounds,soundCategories,classifyingSounds,generatedBeatId,prepareParameters}=useSession();
  if(pathname==='/profile'||pathname==='/beats'||pathname==='/how-to')return null;
  const steps=[
    {path:'/library',name:'Sounds',enabled:true,disabledReason:''},
    {path:'/parameters',name:'Parameters',enabled:selectedSounds.length>0,disabledReason:'Select at least one sound first'},
    {path:generatedBeatId?`/beat?id=${encodeURIComponent(generatedBeatId)}`:'/beat',name:'Listen & export',enabled:Boolean(generatedBeatId),disabledReason:'Generate a beat first'},
  ];
  return <nav className="workflow" aria-label="Create a beat steps">{steps.map((step,index)=><div className="workflow-step" key={step.path}>
    <Link to={step.path} aria-current={pathname===new URL(step.path,window.location.origin).pathname?'step':undefined} aria-disabled={!step.enabled||index===1&&classifyingSounds} tabIndex={step.enabled&&!(index===1&&classifyingSounds)?undefined:-1} title={!step.enabled?step.disabledReason:undefined} onClick={async event=>{if(!step.enabled||index===1&&classifyingSounds){event.preventDefault();return;}if(index===1&&selectedSounds.some(sound=>!soundCategories[sound.id])){event.preventDefault();if(await prepareParameters())navigate('/parameters');}}} className={`${pathname===new URL(step.path,window.location.origin).pathname?'current':''} ${!step.enabled?'disabled':''}`.trim()}><span>{index+1}</span>{index===1&&classifyingSounds?'Classifying…':step.name}</Link>
    {index<2&&<ArrowRight size={28}/>}
  </div>)}</nav>;
}
function Shell() {
  const {pathname}=useLocation();
  const {guest,welcomeOpen,dismissWelcome}=useSession();
  const [beatsSignInPrompt,setBeatsSignInPrompt]=useState(false);
  return <div className="app-shell"><header className="app-header"><div className="app-header-inner"><Logo compact/>
    <nav className="app-nav" aria-label="Main navigation"><Link to="/library" className={['/library','/parameters','/beat'].includes(pathname)?'active':''}><AudioLines size={19}/><span>Beat creator</span></Link><NavLink to="/beats" onClick={event=>{if(guest){event.preventDefault();setBeatsSignInPrompt(true);}}}><History size={18}/><span>My beats</span></NavLink><NavLink to="/how-to"><BookOpen size={18}/><span>How-to</span></NavLink>{guest?<Link to="/login"><span className="guest-avatar">G</span><span>Sign in</span></Link>:<NavLink to="/profile"><User size={19}/><span>Profile</span></NavLink>}</nav>
  </div></header><div className="workspace"><Workflow/><Outlet/></div>{welcomeOpen&&<WelcomeDialog onClose={dismissWelcome}/>} {beatsSignInPrompt&&<SignInPrompt message="Sign in to view and manage your saved beats." returnTo="/beats" onClose={()=>setBeatsSignInPrompt(false)}/>}</div>;
}
function WelcomeDialog({onClose}:{onClose:()=>void}) {
  return <Modal title="Welcome to Encore" onClose={onClose} className="welcome-modal"><div className="welcome-content"><p>Turn everyday sounds into a beat in just a few steps.</p><div className="welcome-actions"><Link className="button secondary" to="/how-to" onClick={onClose}><BookOpen size={17}/>See how Encore works</Link><Link className="button primary" to="/library" onClick={onClose}><AudioLines size={17}/>Create a beat</Link></div></div></Modal>;
}
function ActionDialog({title,onClose,children}:{title:string;onClose:()=>void;children?:ReactNode}) {
  return <Modal title={title} onClose={onClose}>{children}<div className="modal-actions"><button className="button secondary" onClick={onClose}>Cancel</button></div></Modal>;
}
function FlagDialog({sound,busy,error,onClose,onSubmit}:{sound:SoundView;busy:boolean;error:string;onClose:()=>void;onSubmit:(reason:string)=>Promise<void>}) {
  const [reason,setReason]=useState('');
  const [validationError,setValidationError]=useState('');
  const submit=async()=>{
    if(!reason){setValidationError('Choose a reason before flagging this sample.');return;}
    setValidationError('');
    await onSubmit(reason);
  };
  return <Modal title="Flag sample" onClose={onClose}>
    <div className="flag-dialog">
      <div className="flag-dialog-intro">
        <span className="flag-dialog-icon" aria-hidden="true"><Flag size={19}/></span>
        <div><p>Report <strong>“{sound.name}”</strong> for review.</p><p className="flag-dialog-note">A moderation report will be sent to the review team.</p></div>
      </div>
      <label className="form-label" htmlFor="flag-reason">Reason
        <select id="flag-reason" value={reason} aria-invalid={Boolean(validationError)} aria-describedby={validationError?'flag-reason-error':undefined} onChange={event=>{setReason(event.target.value);setValidationError('');}}>
          <option value="">Choose a reason</option>
          <option value="Inappropriate content">Inappropriate content</option>
          <option value="Copyright concern">Copyright concern</option>
          <option value="Spam or misleading">Spam or misleading</option>
        </select>
      </label>
      {validationError&&<p id="flag-reason-error" className="field-error" role="alert">{validationError}</p>}
      {error&&<p className="service-message error" role="alert">{error}</p>}
      <div className="modal-actions flag-dialog-actions"><button className="button secondary" disabled={busy} onClick={onClose}>Cancel</button><button className="button primary" disabled={busy} onClick={submit}>{busy?'Flagging…':'Flag sample'}</button></div>
    </div>
  </Modal>;
}
function SignInPrompt({message,onClose,returnTo}:{message:string;onClose:()=>void;returnTo?:string}) {
  const location=useLocation();const destination=returnTo??`${location.pathname}${location.search}`;
  return <Modal title="Sign in to continue" onClose={onClose}><p className="muted">{message}</p><div className="modal-actions"><button className="button secondary" onClick={onClose}>Not now</button><Link className="button primary" to={`/login?returnTo=${encodeURIComponent(destination)}`}>Go to sign in</Link></div></Modal>;
}

type RecordingPhase='idle'|'requesting'|'countdown'|'recording'|'review'|'saving'|'error';
const COUNTDOWN_DURATION_MS=3000;
const RECORDING_DURATION_MS=1500;
function RecordDialog({onClose,onSaved}:{onClose:()=>void;onSaved:(sound:SoundView)=>void}) {
  const [phase,setPhase]=useState<RecordingPhase>('idle');
  const [countdown,setCountdown]=useState(3);
  const [recordingUrl,setRecordingUrl]=useState('');
  const [recordingBlob,setRecordingBlob]=useState<Blob|null>(null);
  const [recordingWaveform,setRecordingWaveform]=useState<number[]>(()=>Array.from({length:72},()=>0));
  const [title,setTitle]=useState('New recording');
  const [duration,setDuration]=useState(1.5);
  const [trimStart,setTrimStart]=useState(0);
  const [trimEnd,setTrimEnd]=useState(1.5);
  const [previewing,setPreviewing]=useState(false);
  const [error,setError]=useState('');
  const audioRef=useRef<HTMLAudioElement>(null);
  const trimTrackRef=useRef<HTMLDivElement>(null);
  const draggingRef=useRef<'start'|'end'|null>(null);
  const streamRef=useRef<MediaStream|null>(null);
  const countdownAudioRef=useRef<AudioContext|null>(null);
  const captureSourceRef=useRef<MediaStreamAudioSourceNode|null>(null);
  const captureProcessorRef=useRef<ScriptProcessorNode|null>(null);
  const captureSinkRef=useRef<GainNode|null>(null);
  const countdownFrameRef=useRef<number|null>(null);
  const previewFrameRef=useRef<number|null>(null);
  const timersRef=useRef<ReturnType<typeof setTimeout>[]>([]);
  const captureVersionRef=useRef(0);
  const trimEdgeInset=8;

  const clearResources=()=>{
    captureVersionRef.current+=1;
    timersRef.current.forEach(clearTimeout);
    timersRef.current=[];
    if(countdownFrameRef.current!==null)cancelAnimationFrame(countdownFrameRef.current);
    countdownFrameRef.current=null;
    if(previewFrameRef.current!==null)cancelAnimationFrame(previewFrameRef.current);
    previewFrameRef.current=null;
    if(captureProcessorRef.current)captureProcessorRef.current.onaudioprocess=null;
    try{captureSourceRef.current?.disconnect();}catch{/* Already disconnected. */}
    try{captureProcessorRef.current?.disconnect();}catch{/* Already disconnected. */}
    try{captureSinkRef.current?.disconnect();}catch{/* Already disconnected. */}
    captureSourceRef.current=null;captureProcessorRef.current=null;captureSinkRef.current=null;
    streamRef.current?.getTracks().forEach(track=>track.stop());
    streamRef.current=null;
    if(countdownAudioRef.current){void countdownAudioRef.current.close().catch(()=>undefined);countdownAudioRef.current=null;}
  };
  const playCountdownBeep=(frequency=760)=>{
    const context=countdownAudioRef.current;if(!context)return;
    void context.resume().then(()=>{
      const oscillator=context.createOscillator();const gain=context.createGain();const now=context.currentTime;
      oscillator.type='sine';oscillator.frequency.setValueAtTime(frequency,now);
      gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.18,now+.01);gain.gain.exponentialRampToValueAtTime(.0001,now+.13);
      oscillator.connect(gain);gain.connect(context.destination);oscillator.start(now);oscillator.stop(now+.14);
    }).catch(()=>undefined);
  };
  const reset=()=>{
    clearResources();
    if(recordingUrl)URL.revokeObjectURL(recordingUrl);
    setRecordingUrl('');setRecordingBlob(null);setRecordingWaveform(Array.from({length:72},()=>0));setTitle('New recording');setDuration(1.5);setTrimStart(0);setTrimEnd(1.5);setPreviewing(false);setError('');setCountdown(3);setPhase('idle');
  };
  useEffect(()=>()=>{clearResources();if(recordingUrl)URL.revokeObjectURL(recordingUrl);},[recordingUrl]);

  const startCapture=async()=>{
    setError('');setPhase('requesting');
    try{
      if(!navigator.mediaDevices?.getUserMedia||typeof AudioContext==='undefined')throw new Error('Audio recording is not supported in this browser.');
      const context=new AudioContext();
      countdownAudioRef.current=context;
      await context.resume();
      const stream=await navigator.mediaDevices.getUserMedia({audio:true});
      streamRef.current=stream;
      const captureVersion=++captureVersionRef.current;
      const source=context.createMediaStreamSource(stream);
      const processor=context.createScriptProcessor(1024,Math.max(1,Math.min(2,source.channelCount||1)),1);
      const sink=context.createGain();sink.gain.value=0;
      source.connect(processor);processor.connect(sink);sink.connect(context.destination);
      captureSourceRef.current=source;captureProcessorRef.current=processor;captureSinkRef.current=sink;
      const targetFrames=Math.round(context.sampleRate*RECORDING_DURATION_MS/1000);
      let capturedChannels:Float32Array[]|null=null;
      let capturedFrames=0;
      let captureArmed=false;
      let captureStarted=false;
      const releaseCapture=()=>{
        processor.onaudioprocess=null;
        try{source.disconnect();}catch{/* Already disconnected. */}
        try{processor.disconnect();}catch{/* Already disconnected. */}
        try{sink.disconnect();}catch{/* Already disconnected. */}
        if(captureSourceRef.current===source)captureSourceRef.current=null;
        if(captureProcessorRef.current===processor)captureProcessorRef.current=null;
        if(captureSinkRef.current===sink)captureSinkRef.current=null;
        stream.getTracks().forEach(track=>track.stop());
        if(streamRef.current===stream)streamRef.current=null;
        if(countdownAudioRef.current===context){countdownAudioRef.current=null;void context.close().catch(()=>undefined);}
        timersRef.current.forEach(clearTimeout);timersRef.current=[];
      };
      processor.onaudioprocess=event=>{
        if(!captureArmed||captureVersion!==captureVersionRef.current)return;
        if(!captureStarted){captureStarted=true;setPhase('recording');playCountdownBeep(1040);}
        const input=event.inputBuffer;
        if(!capturedChannels)capturedChannels=Array.from({length:input.numberOfChannels},()=>new Float32Array(targetFrames));
        const frameCount=Math.min(input.length,targetFrames-capturedFrames);
        for(let channel=0;channel<capturedChannels.length;channel++)capturedChannels[channel].set(input.getChannelData(Math.min(channel,input.numberOfChannels-1)).subarray(0,frameCount),capturedFrames);
        capturedFrames+=frameCount;
        if(capturedFrames<targetFrames)return;
        captureArmed=false;releaseCapture();
        if(captureVersion!==captureVersionRef.current||!capturedChannels)return;
        try{
          const captured=createPcmWavBlob(capturedChannels,context.sampleRate);
          const exactDuration=targetFrames/context.sampleRate;
          const url=URL.createObjectURL(captured);
          setDuration(exactDuration);setRecordingBlob(captured);setRecordingUrl(url);setTrimStart(0);setTrimEnd(exactDuration);setPhase('review');
          waveformFromBlob(captured,72).then(setRecordingWaveform).catch(()=>setRecordingWaveform(Array.from({length:72},()=>0)));
        }catch(reason){setError(serviceErrorMessage(reason));setPhase('error');}
      };
      setPhase('countdown');setCountdown(3);playCountdownBeep();
      let countdownDeadline=0;
      let shownCountdown=3;
      const updateCountdown=()=>{
        const remaining=countdownDeadline-performance.now();
        if(remaining<=0){
          countdownFrameRef.current=null;
          captureArmed=true;
          timersRef.current.push(setTimeout(()=>{
            if(!captureArmed||captureVersion!==captureVersionRef.current)return;
            captureArmed=false;releaseCapture();setError('The microphone did not provide audio in time. Please try again.');setPhase('error');
          },5000));
          return;
        }
        const nextCountdown=Math.max(1,Math.ceil(remaining/1000));
        if(nextCountdown!==shownCountdown){shownCountdown=nextCountdown;setCountdown(nextCountdown);playCountdownBeep();}
        countdownFrameRef.current=requestAnimationFrame(updateCountdown);
      };
      // Wait through a paint before starting the clock so rendering the initial
      // "3" cannot consume part of its one-second interval.
      countdownFrameRef.current=requestAnimationFrame(()=>{
        countdownFrameRef.current=requestAnimationFrame(()=>{
          countdownDeadline=performance.now()+COUNTDOWN_DURATION_MS;
          updateCountdown();
        });
      });
    }catch(reason){
      clearResources();
      const denied=reason instanceof DOMException&&(['NotAllowedError','SecurityError'].includes(reason.name));
      setError(denied?'Microphone access was denied. Allow access in your browser settings and try again.':serviceErrorMessage(reason));
      setPhase('error');
    }
  };
  const save=async()=>{
    if(!recordingBlob)return;
    if(!title.trim()){setError('Enter a name for this recording before saving.');return;}
    setPhase('saving');setError('');
    try{const fullSelection=trimStart<=.005&&Math.abs(trimEnd-duration)<=.005;const prepared=fullSelection?{blob:recordingBlob,durationSeconds:trimEnd}:{...await clipAudioBlob(recordingBlob,trimStart,trimEnd)};const sound=await soundService.uploadRecording({name:title.trim(),blob:prepared.blob,trimStartSeconds:0,trimEndSeconds:prepared.durationSeconds});onSaved(sound);onClose();}
    catch(reason){setError(serviceErrorMessage(reason));setPhase('review');}
  };
  const previewSelection=async()=>{
    const audio=audioRef.current;if(!audio)return;
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=trimStart;await audio.play();
    const monitor=()=>{if(audio.paused){previewFrameRef.current=null;return;}if(audio.currentTime>=trimEnd){audio.currentTime=trimEnd;audio.pause();previewFrameRef.current=null;return;}previewFrameRef.current=requestAnimationFrame(monitor);};
    previewFrameRef.current=requestAnimationFrame(monitor);
  };
  const moveTrim=(kind:'start'|'end',value:number)=>{
    const clamped=Math.max(0,Math.min(duration,value));
    if(kind==='start')setTrimStart(Math.min(clamped,trimEnd-.05));
    else setTrimEnd(Math.max(clamped,trimStart+.05));
  };
  const dragTrim=(event:ReactPointerEvent<HTMLDivElement>)=>{
    const kind=draggingRef.current;const track=trimTrackRef.current;if(!kind||!track)return;
    const rect=track.getBoundingClientRect();const playableWidth=Math.max(1,rect.width-trimEdgeInset*2);moveTrim(kind,(event.clientX-rect.left-trimEdgeInset)/playableWidth*duration);
  };
  const beginTrimDrag=(kind:'start'|'end',event:ReactPointerEvent<HTMLButtonElement>)=>{
    draggingRef.current=kind;event.currentTarget.setPointerCapture(event.pointerId);event.preventDefault();
  };
  const trimKey=(kind:'start'|'end',event:ReactKeyboardEvent<HTMLButtonElement>)=>{
    const direction=event.key==='ArrowLeft'?-1:event.key==='ArrowRight'?1:0;if(!direction)return;
    event.preventDefault();moveTrim(kind,(kind==='start'?trimStart:trimEnd)+direction*.01);
  };
  const formatTrim=(value:number)=>`${value.toFixed(2)}s`;
  const trimPosition=(value:number)=>{const ratio=duration?value/duration:0;return `calc(${ratio*100}% + ${trimEdgeInset-ratio*trimEdgeInset*2}px)`;};
  const trimWidth=duration?`calc(${(trimEnd-trimStart)/duration*100}% - ${(trimEnd-trimStart)/duration*trimEdgeInset*2}px)`:'calc(100% - 16px)';
  const close=()=>{clearResources();onClose();};

  return <Modal title="Record sound" onClose={close} className="record-sound-modal">
    <div className="capture-zone" aria-live="polite">
      {phase==='idle'&&<><button className="record-circle" onClick={startCapture} aria-label="Start three second countdown"><Mic size={30}/></button><strong>Ready to record?</strong><span>You’ll get a 3-second countdown. Maximum duration: 1.5 seconds.</span></>}
      {phase==='requesting'&&<><Mic size={34}/><strong>Waiting for microphone…</strong><span>Approve access in your browser to begin the countdown.</span></>}
      {phase==='countdown'&&<><strong className="countdown-number">{countdown}</strong><span>Get your sound ready</span></>}
      {phase==='recording'&&<><span className="recording-pulse"/><strong>Recording…</strong><span>Capturing 1.5 seconds</span></>}
      {phase==='review'&&recordingUrl&&<><strong>Drag the waveform edges to trim</strong><label className="form-label recording-title">Recording name<input value={title} maxLength={80} onChange={event=>setTitle(event.target.value)} /></label><audio ref={audioRef} className="visually-hidden" src={recordingUrl} preload="metadata" onLoadedMetadata={event=>{const measured=Number.isFinite(event.currentTarget.duration)?event.currentTarget.duration:RECORDING_DURATION_MS/1000;const next=Math.min(measured,RECORDING_DURATION_MS/1000);setDuration(next);setTrimEnd(next);}} onPlay={()=>setPreviewing(true)} onPause={()=>{setPreviewing(false);if(previewFrameRef.current!==null)cancelAnimationFrame(previewFrameRef.current);previewFrameRef.current=null;}} onEnded={()=>setPreviewing(false)} onTimeUpdate={event=>{if(event.currentTarget.currentTime>=trimEnd){event.currentTarget.currentTime=trimEnd;event.currentTarget.pause();}}}/><div className="trim-editor">
        <div ref={trimTrackRef} className="trim-track" onPointerMove={dragTrim} onPointerUp={()=>{draggingRef.current=null;}} onPointerCancel={()=>{draggingRef.current=null;}}>
          <div className="trim-waveform-bars" aria-hidden="true">{recordingWaveform.map((value,index)=><span key={index} style={{height:`${Math.max(3,value*100)}%`}}/>)}</div>
          <div className="trim-selection" style={{left:trimPosition(trimStart),width:trimWidth}} aria-hidden="true"/>
          <button type="button" className="trim-handle trim-handle-start" style={{left:trimPosition(trimStart)}} role="slider" aria-label="Sample start" aria-valuemin={0} aria-valuemax={trimEnd} aria-valuenow={trimStart} aria-valuetext={formatTrim(trimStart)} onPointerDown={event=>beginTrimDrag('start',event)} onKeyDown={event=>trimKey('start',event)}/>
          <button type="button" className="trim-handle trim-handle-end" style={{left:trimPosition(trimEnd)}} role="slider" aria-label="Sample stop" aria-valuemin={trimStart} aria-valuemax={duration} aria-valuenow={trimEnd} aria-valuetext={formatTrim(trimEnd)} onPointerDown={event=>beginTrimDrag('end',event)} onKeyDown={event=>trimKey('end',event)}/>
        </div>
        <div className="trim-values"><span>Start <output>{formatTrim(trimStart)}</output></span><span>Stop <output>{formatTrim(trimEnd)}</output></span></div>
        <div className="trim-summary"><span>Saved length</span><strong>{formatTrim(trimEnd-trimStart)}</strong></div>
      </div><button className="button secondary preview-trim" onClick={previewSelection}>{previewing?<Pause size={16}/>:<Play size={16}/>} {previewing?'Pause preview':'Preview selection'}</button><span>Only the selected audio will be clipped and uploaded.</span></>}
      {phase==='saving'&&<><strong>Saving recording…</strong><span>Sending your sound to the library service.</span></>}
      {phase==='error'&&<><strong>Recording unavailable</strong><span>{error}</span></>}
    </div>
    {error&&phase==='review'&&<p className="service-message error" role="alert">{error}</p>}
    <div className="modal-actions">
      {(phase==='error'||phase==='review')&&<button className="button secondary" onClick={reset}><RotateCcw size={16}/>Try again</button>}
      {phase==='review'&&<button className="button primary" onClick={save}>Save sound</button>}
      <button className="button secondary" onClick={close}>Cancel</button>
    </div>
  </Modal>;
}

function LibraryPage() {
  const {guest,selectedSounds,toggleSound,updateSelectedSound,removeSound,classifyingSounds,classificationError,prepareParameters}=useSession();
  const navigate=useNavigate();
  const [tab,setTab]=useState<'mine'|'public'>(guest?'public':'mine');
  const [signInPrompt,setSignInPrompt]=useState('');
  const [query,setQuery]=useState('');
  const [soundsByScope,setSoundsByScope]=useState<Record<'mine'|'public',SoundView[]>>({mine:[],public:[]});
  const [dialog,setDialog]=useState<{type:string;sound?:SoundView}|null>(null);
  const [serviceError,setServiceError]=useState('');
  const [busy,setBusy]=useState('');
  const [flaggedIds,setFlaggedIds]=useState<string[]>([]);
  const [editingSoundId,setEditingSoundId]=useState<string|null>(null);
  const [soundNameDraft,setSoundNameDraft]=useState('');
  const shown=soundsByScope[tab].filter(sound=>sound.name.toLowerCase().includes(query.toLowerCase()));
  const run=async(label:string,operation:()=>Promise<unknown>)=>{setBusy(label);setServiceError('');try{await operation();return true;}catch(reason){setServiceError(serviceErrorMessage(reason));return false;}finally{setBusy('');}};
  const updateLibrarySound=(updated:SoundView)=>{setSoundsByScope(current=>({
    mine:current.mine.map(sound=>sound.id===updated.id?updated:sound),
    public:updated.visibility==='public'?(current.public.some(sound=>sound.id===updated.id)?current.public.map(sound=>sound.id===updated.id?updated:sound):[updated,...current.public]):current.public.filter(sound=>sound.id!==updated.id),
  }));updateSelectedSound(updated);};
  useEffect(()=>{const controller=new AbortController();setServiceError('');const load=async()=>{if(!guest)await profileService.get(controller.signal);const scopes:('mine'|'public')[]=guest?['public']:['mine','public'];for(const scope of scopes)void soundService.list({scope,signal:controller.signal}).then(rows=>setSoundsByScope(current=>({...current,[scope]:rows}))).catch(reason=>{if(reason instanceof DOMException&&reason.name==='AbortError')return;setServiceError(serviceErrorMessage(reason));});};void load().catch(reason=>{if(reason instanceof DOMException&&reason.name==='AbortError')return;setServiceError(serviceErrorMessage(reason));});return()=>controller.abort();},[guest]);
  const finishRename=async(sound:SoundView)=>{
    const name=soundNameDraft.trim();
    if(!name||name===sound.name){setEditingSoundId(null);setSoundNameDraft('');return;}
    let updated:SoundView|undefined;
    const saved=await run(`rename-${sound.id}`,async()=>{updated=await soundService.rename(sound.id,name);});
    if(saved&&updated){updateLibrarySound(updated);setEditingSoundId(null);setSoundNameDraft('');}
  };
  const previewSound=async(sound:SoundView)=>{
    const playback=await soundService.getPlayback(sound.id);
    const audio=new Audio(playback.url);
    await new Promise<void>((resolve,reject)=>{audio.addEventListener('loadedmetadata',()=>resolve(),{once:true});audio.addEventListener('error',()=>reject(new Error('The sample could not be loaded.')),{once:true});});
    audio.currentTime=playback.trimStartSeconds;
    audio.addEventListener('timeupdate',()=>{if(playback.trimEndSeconds!==undefined&&audio.currentTime>=playback.trimEndSeconds)audio.pause();});
    await audio.play();
    if(playback.trimEndSeconds!==undefined)setTimeout(()=>{if(!audio.paused)audio.pause();},Math.max(0,playback.trimEndSeconds-playback.trimStartSeconds)*1000);
  };
  const openPrivateLibrary=()=>{if(guest){setSignInPrompt('Guest mode includes community sounds only. Sign in to access your private sound library.');return;}setTab('mine');};
  const openRecorder=()=>{if(guest){setSignInPrompt('Sign in to record and save your own sounds.');return;}setServiceError('');setDialog({type:'Record sound'});};
  return <main className="page library-page">
    <PageHeader title="Select your sounds" description="Record sounds up to 1.5 seconds and select samples for your beat.">{guest&&<span className="guest-mode-badge">Guest mode · public sounds only</span>}</PageHeader>
    <div className="library-layout"><section className="sound-library">
      <div className="library-controls"><div className="library-tab-actions">
        <div className="library-tabs" role="tablist" aria-label="Sound library" onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const next=tab==='mine'?'public':'mine';if(next==='mine')openPrivateLibrary();else setTab('public');e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[tab==='mine'?1:0]?.focus();}}}>
          <button role="tab" aria-selected={tab==='mine'} className={tab==='mine'?'active':''} onClick={openPrivateLibrary}><LockKeyhole size={16}/>My sounds<span>{soundsByScope.mine.length}</span></button>
          <button role="tab" aria-selected={tab==='public'} className={tab==='public'?'active':''} onClick={()=>setTab('public')}><Globe2 size={16}/>Community<span>{soundsByScope.public.length}</span></button>
        </div>
        <button className="button primary record-action" onClick={openRecorder}><Mic size={21}/>Record a sound</button>
      </div><div className="library-tools"><label className="search"><Search size={17}/><input aria-label="Search sounds" placeholder="Find a sound…" value={query} onChange={event=>setQuery(event.target.value)}/></label></div></div>
      <div className="sound-grid">{shown.map(sound=><article key={sound.id} className={`sound-card ${sound.owned&&!guest?'owned-sound':''} visibility-${sound.visibility} ${selectedSounds.some(s=>s.id===sound.id)?'selected':''}`}>
        <div className="sound-card-top">{sound.owned&&!guest?<button className="delete-sound-button" aria-label={`Delete ${sound.name}`} onClick={()=>{setServiceError('');setDialog({type:'Delete sound',sound});}}><Trash2 size={15}/>Delete</button>:<button className={`flag-sound-button ${flaggedIds.includes(sound.id)?'flagged':''}`} aria-label={`Flag ${sound.name}`} disabled={flaggedIds.includes(sound.id)} onClick={()=>{if(guest){setSignInPrompt('Sign in before reporting a community sample.');return;}setServiceError('');setDialog({type:'Flag sample',sound});}}><Flag size={15}/>{flaggedIds.includes(sound.id)?'Flagged':'Flag'}</button>}</div>
        <div className="sound-name">{editingSoundId===sound.id?<form className="sound-name-form" onSubmit={event=>{event.preventDefault();void finishRename(sound);}}><input autoFocus aria-label={`Rename ${sound.name}`} maxLength={100} value={soundNameDraft} onChange={event=>setSoundNameDraft(event.target.value)} onBlur={()=>void finishRename(sound)} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();setEditingSoundId(null);setSoundNameDraft('');}}}/></form>:sound.owned&&!guest?<button type="button" className="sound-name-button" aria-label={`Rename ${sound.name}`} title="Click to rename" onClick={()=>{setEditingSoundId(sound.id);setSoundNameDraft(sound.name);}}>{sound.name}</button>:<h3>{sound.name}</h3>}{sound.visibility==='public'?<span className="visibility-badge creator-badge" title={`Created by ${sound.creator}`}>by {sound.creator}</span>:<span className="visibility-badge"><LockKeyhole size={12}/> Private</span>}</div>
        <div className="sound-preview"><button className="preview-button" aria-label={`Preview ${sound.name}`} disabled={busy===`preview-${sound.id}`} onClick={()=>run(`preview-${sound.id}`,()=>previewSound(sound))}><Play size={17} fill="currentColor"/></button><Wave values={sound.waveform}/></div>
        <div className="sound-card-bottom">{sound.owned&&!guest&&<button className="add-button publish-button" disabled={busy===`visibility-${sound.id}`} onClick={async()=>{const next=sound.visibility==='private'?'public':'private';let updated:SoundView|undefined;if(await run(`visibility-${sound.id}`,async()=>{updated=await soundService.setVisibility(sound.id,next);})&&updated)updateLibrarySound(updated);}}>{sound.visibility==='private'?<Globe2 size={14}/>:<LockKeyhole size={14}/>}Make {sound.visibility==='private'?'public':'private'}</button>}
          <button className={`add-button ${selectedSounds.some(item=>item.id===sound.id)?'added':''}`} aria-pressed={selectedSounds.some(item=>item.id===sound.id)} disabled={!selectedSounds.some(item=>item.id===sound.id)&&selectedSounds.length>=4} onClick={()=>{if(!toggleSound(sound))setServiceError('You can select up to four sounds for a beat.');}}>{selectedSounds.some(item=>item.id===sound.id)?<><Check size={14}/>Added</>:<><Plus size={14}/>Add to beat</>}</button>
        </div>
      </article>)}</div>
      {serviceError&&<p className="service-message error" role="alert">{serviceError}</p>}
    </section><aside className="beat-tray"><div className="mobile-tray-title"><div className="tray-heading"><h3>Selected sounds</h3><span className="count">{selectedSounds.length}</span></div></div>
      <div className="tray-sounds">{selectedSounds.map((sound,index)=><div className="tray-sound" key={sound.id}><span className="track-number">{String(index+1).padStart(2,'0')}</span><div><strong>{sound.name}</strong></div><button className="icon-button" aria-label={`Remove ${sound.name}`} onClick={()=>removeSound(sound.id)}><X size={14}/></button></div>)}</div>
      {selectedSounds.length?<button className="button primary full continue-action" disabled={classifyingSounds} onClick={async()=>{if(await prepareParameters())navigate('/parameters');}}>{classifyingSounds?'Classifying sounds…':<>Continue to parameters<ArrowRight size={21}/></>}</button>:<button className="button primary full continue-action" disabled aria-label="Select at least one sound to continue">Select a sound to continue</button>}
      {classificationError&&<p className="service-message error" role="alert">{classificationError}</p>}
    </aside></div>
    {dialog?.type==='Record sound'&&<RecordDialog onClose={()=>setDialog(null)} onSaved={sound=>setSoundsByScope(current=>({...current,mine:[sound,...current.mine]}))}/>} 
    {dialog?.type==='Delete sound'&&<ActionDialog title={dialog.type} onClose={()=>setDialog(null)}>
      {dialog.type==='Delete sound'&&<><p className="muted">Delete “{dialog.sound?.name}”?</p><button className="button secondary" disabled={busy==='delete'} onClick={async()=>{if(dialog.sound&&await run('delete',()=>soundService.delete(dialog.sound!.id))){const deletedId=dialog.sound.id;setSoundsByScope(current=>({mine:current.mine.filter(sound=>sound.id!==deletedId),public:current.public.filter(sound=>sound.id!==deletedId)}));removeSound(deletedId);setDialog(null);}}}>Delete sound</button></>}
      {serviceError&&<p className="service-message error" role="alert">{serviceError}</p>}
    </ActionDialog>}
    {dialog?.type==='Flag sample'&&dialog.sound&&<FlagDialog
      sound={dialog.sound}
      busy={busy==='flag'}
      error={serviceError}
      onClose={()=>setDialog(null)}
      onSubmit={async reason=>{if(await run('flag',()=>soundService.flag(dialog.sound!.id,reason))){setFlaggedIds(current=>[...current,dialog.sound!.id]);setDialog(null);}}}
    />}
    {signInPrompt&&<SignInPrompt message={signInPrompt} onClose={()=>setSignInPrompt('')}/>}
  </main>;
}
function SelectField({label,value,options,onChange}:{label:string;value:string;options:readonly string[];onChange?:(value:string)=>void}) {
  return <label className="form-label">{label}<select value={value} onChange={event=>onChange?.(event.target.value)}>{options.map(option=><option key={option} value={option}>{option[0].toUpperCase()+option.slice(1)}</option>)}</select></label>;
}
function Parameters() {
  const {guest,selectedSounds,soundCategories,setSoundCategory,setPendingGuestBeat,setGeneratedBeatId}=useSession();
  const [tempo,setTempo]=useState(120);
  const [genre,setGenre]=useState('electronic');
  const [durationSeconds,setDurationSeconds]=useState(10);
  const [beatName,setBeatName]=useState('');
  const [generating,setGenerating]=useState(false);
  const [error,setError]=useState('');
  const [guestLimitReached,setGuestLimitReached]=useState(false);
  const navigate=useNavigate();
  const percussionCount=selectedSounds.filter(sound=>soundCategories[sound.id]==='percussion').length;
  const requiredPercussionCount=selectedSounds.length===1?1:2;
  const generate=async()=>{
    if(!selectedSounds.length){setError('Select at least one sound before generating a beat.');return;}
    if(percussionCount<requiredPercussionCount){setGuestLimitReached(false);setError(requiredPercussionCount===1?'Classify the selected sound as Percussion before generating your beat.':'Classify at least two sounds as Percussion before generating your beat.');return;}
    setGenerating(true);setError('');setGuestLimitReached(false);
    try{
      const beat=await beatService.generate({sounds:selectedSounds.map(sound=>({soundId:sound.id,category:soundCategories[sound.id]})),parameters:{tempo,genre,durationSeconds},guest,title:beatName.trim()||undefined});
      if(guest&&beat.guestToken)setPendingGuestBeat({id:beat.id,token:beat.guestToken});
      setGeneratedBeatId(beat.id);
      navigate(`/beat?id=${encodeURIComponent(beat.id)}`);
    }catch(reason){setGuestLimitReached(guest&&reason instanceof ApiError&&reason.status===429);setError(serviceErrorMessage(reason));}finally{setGenerating(false);}
  };
  return <main className="page"><PageHeader title="Set beat parameters" description="Name your beat and choose its tempo, duration, and style."/>
    <div className="parameters-layout"><section className="panel parameter-panel">
      <div className="parameter-option beat-name-option"><label className="form-label" htmlFor="beat-name">Beat name<input id="beat-name" maxLength={100} placeholder="Untitled beat" value={beatName} onChange={event=>setBeatName(event.target.value)}/></label></div>
      <div className="parameter-option"><div className="tempo-heading"><label htmlFor="tempo">Tempo</label><div><output htmlFor="tempo" className="tempo-value">{tempo}</output><span>BPM</span></div></div>
        <input id="tempo" aria-label="Tempo" type="range" min={MIN_TEMPO} max={MAX_TEMPO} value={tempo} onChange={event=>setTempo(Number(event.target.value))}/>
        <div className="range-labels"><span>{MIN_TEMPO} BPM</span><span>{MAX_TEMPO} BPM</span></div></div>
      <div className="parameter-option"><div className="tempo-heading"><label htmlFor="duration">Beat duration</label><div><output htmlFor="duration" className="tempo-value">{durationSeconds}</output><span>seconds</span></div></div>
        <input id="duration" aria-label="Beat duration" type="range" min={1} max={30} value={durationSeconds} onChange={event=>setDurationSeconds(Number(event.target.value))}/>
        <div className="range-labels"><span>1 second</span><span>30 seconds</span></div></div>
      <div className="parameter-option"><SelectField label="Style / genre" value={genre} options={genres} onChange={setGenre}/></div>
      <fieldset className="sound-category-list"><legend>Sound categories</legend><p className="muted">Adjust how each sound is used in this beat.</p><p className="parameter-requirement"><strong>Required:</strong> A one-sound beat needs one Percussion sound; beats with multiple sounds need at least two. Currently {percussionCount} of {requiredPercussionCount}.</p>{selectedSounds.map(sound=><SelectField key={sound.id} label={sound.name} value={soundCategories[sound.id]} options={categoryOptions} onChange={value=>{setError('');setGuestLimitReached(false);setSoundCategory(sound.id,value as SoundCategory);}}/>)}</fieldset>
    </section><aside className="panel session-summary"><h2>Your settings</h2>{[['Name',beatName.trim()||'Untitled beat'],['Sounds',String(selectedSounds.length)],['Tempo',`${tempo} BPM`],['Duration',`${durationSeconds} seconds`],['Style',genre]].map(([label,value])=><div className="summary-row" key={label}><span>{label}</span><strong>{value}</strong></div>)}
      <button className="button primary full" onClick={generate} disabled={generating||!selectedSounds.length}>{generating?'Generating…':'Generate beat'}</button>{error&&<p className="service-message error" role="alert">{guestLimitReached&&error.includes('Sign in')?<>{error.slice(0,error.indexOf('Sign in'))}<Link to={`/login?returnTo=${encodeURIComponent('/parameters')}`}>Sign in</Link>{error.slice(error.indexOf('Sign in')+'Sign in'.length)}</>:error}</p>}<Link className="back-link" to="/library"><ArrowLeft size={14}/>Back to sounds</Link>
    </aside></div>
  </main>;
}
function GenerationLoading({status}:{status:BeatOutput['status']}){
  const processing=status==='processing';
  return <div className="generation-loading" role="status" aria-live="polite">
    <div className="generation-pulse" aria-hidden="true"><span/><span/><span/></div>
    <div className="generation-bars" aria-hidden="true">{Array.from({length:32},(_,index)=><span key={index} style={{height:`${22+((index*17)%68)}%`,animationDelay:`-${(index%8)*.11}s`}}/>)}</div>
    <div><strong>{processing?'Building your beat…':'Preparing your sounds…'}</strong><p>{processing?'The generator is arranging and rendering your audio.':'Your samples and parameters are waiting for the generator.'}</p></div>
  </div>;
}
function BeatEditor() {
  const {guest,member,pendingGuestBeat,setPendingGuestBeat}=useSession();
  const [signInPrompt,setSignInPrompt]=useState(false);
  const navigate=useNavigate();
  const {search}=useLocation();
  const beatId=new URLSearchParams(search).get('id')??'';
  const [output,setOutput]=useState<BeatOutput|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(0);
  const [editingName,setEditingName]=useState(false);
  const [nameDraft,setNameDraft]=useState('');
  const audioRef=useRef<HTMLAudioElement>(null);
  useEffect(()=>{
    const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
    const wait=()=>new Promise<void>(resolve=>{timer=setTimeout(resolve,1000);});
    const load=async()=>{
      setLoading(true);setError('');
      if(!beatId){setError('Generate a beat before opening the output page.');setLoading(false);return;}
      let guestToken=pendingGuestBeat?.id===beatId?pendingGuestBeat.token:undefined;
      if(guest&&!guestToken){setError('Guest generation credentials are not available from the current backend.');setLoading(false);return;}
      try{
        if(member&&guestToken){
          const claimed=await beatService.claim(beatId,guestToken);if(controller.signal.aborted)return;setPendingGuestBeat(null);guestToken=undefined;setOutput(claimed);
        }
        const deadline=Date.now()+30*60*1000;
        while(!controller.signal.aborted&&Date.now()<deadline){
          let result:BeatOutput;
          try{result=await beatService.getOutput(beatId,{guestToken,signal:controller.signal});}
          catch(reason){if(reason instanceof ApiError&&[0,502,503,504].includes(reason.status)){await wait();continue;}throw reason;}
          if(controller.signal.aborted)return;
          if(result.status==='completed'&&result.audioUrl){try{result={...result,waveform:await waveformFromUrl(result.audioUrl,72,controller.signal)};}catch(reason){if(reason instanceof DOMException&&reason.name==='AbortError')return;}}
          setOutput(result);
          if(result.status==='completed'){if(!result.audioUrl)setError('Beat generation completed, but the backend did not provide playable audio.');setLoading(false);return;}
          if(result.status==='failed'){setError(result.error||'Beat generation failed. Please try again.');setLoading(false);return;}
          await wait();
        }
        if(!controller.signal.aborted){setError('This beat is taking longer than expected. Reopen this page later to check its progress.');setLoading(false);}
      }catch(reason){if(!controller.signal.aborted){if(reason instanceof ApiError&&reason.status===404){navigate('/beats',{replace:true});return;}setError(serviceErrorMessage(reason));setLoading(false);}}
    };
    load();return()=>{controller.abort();if(timer)clearTimeout(timer);};
  },[beatId,guest,member,navigate,pendingGuestBeat]);
  const duration=output?.durationSeconds??0;
  const values=output?.waveform??[];
  const togglePlayback=async()=>{const audio=audioRef.current;if(!audio||!output?.audioUrl)return;if(audio.paused)await audio.play();else audio.pause();};
  const seek=(value:number)=>{const audio=audioRef.current;setTime(value);if(audio)audio.currentTime=value;};
  const finishRename=async()=>{
    if(!output)return;
    const name=nameDraft.trim();
    if(!name||name===output.name){setEditingName(false);setNameDraft('');return;}
    setError('');
    try{const renamed=await beatService.rename(output.id,name,pendingGuestBeat?.id===output.id?pendingGuestBeat.token:undefined);setOutput(current=>current?{...current,name:renamed.name}:current);setEditingName(false);setNameDraft('');}
    catch(reason){setError(serviceErrorMessage(reason));}
  };
  const download=async()=>{
    if(guest){setSignInPrompt(true);return;}
    if(!output)return;
    setError('');
    try{const url=await beatService.getDownloadUrl(output.id);window.location.assign(url);}catch(reason){setError(serviceErrorMessage(reason));}
  };
  const format=(seconds:number)=>`${Math.floor(seconds/60)}:${Math.floor(seconds%60).toString().padStart(2,'0')}`;
  const unavailable=!output?.audioUrl;
  return <main className="page output-page"><PageHeader title="Your beat" description="Listen to your generated audio and download the WAV."><Link className="button secondary" to="/parameters"><Settings2 size={16}/>Parameters</Link></PageHeader>
    <section className="audio-output-card" aria-busy={loading}>
      <div className="audio-output-heading"><div className="beat-output-title">{editingName&&output?<form onSubmit={event=>{event.preventDefault();void finishRename();}}><input autoFocus aria-label="Rename beat" maxLength={100} value={nameDraft} onChange={event=>setNameDraft(event.target.value)} onBlur={()=>void finishRename()} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();setEditingName(false);setNameDraft('');}}}/></form>:output?<button type="button" className="beat-title-button" title="Click to rename" aria-label={`Rename ${output.name}`} onClick={()=>{setNameDraft(output.name);setEditingName(true);}}>{output.name}</button>:<h2>Loading beat…</h2>}</div><button className="button primary" onClick={download} disabled={!guest&&(!output||loading||output.status!=='completed')}><ArrowDownToLine size={17}/>{guest?'Sign in to export':'Download WAV'}</button></div>
      {loading?<GenerationLoading status={output?.status??'queued'}/>:<><div className="output-waveform" aria-label="Audio waveform visualization">{values.map((value,index)=><span key={index} style={{height:`${Math.max(2,value*100)}%`}} className={duration>0&&index/values.length<time/duration?'played':''}/>)}</div>
        <div className="audio-controls">
          <button className="transport-play" onClick={togglePlayback} disabled={unavailable} aria-label={playing?'Pause beat':'Play beat'}>{playing?<Pause size={22} fill="currentColor"/>:<Play size={22} fill="currentColor"/>}</button>
          <span className="audio-time">{format(time)}</span>
          <input aria-label="Beat playback position" type="range" min={0} max={duration} step={0.01} value={Math.min(time,duration)} disabled={unavailable} onChange={event=>seek(Number(event.target.value))}/>
          <span className="audio-time">{format(duration)}</span>
        </div>
        {output?.audioUrl&&<audio ref={audioRef} src={output.audioUrl} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onTimeUpdate={event=>setTime(event.currentTarget.currentTime)} onEnded={()=>setPlaying(false)} onError={()=>setError('The generated audio file could not be loaded.')}/>}</>}
      {error&&<p className="service-message error" role="alert">{error}</p>}
      {!loading&&unavailable&&!error&&<p className="output-empty">The player will activate when the beat output API returns an audio file.</p>}
    </section>
    <Link className="back-link" to="/library"><ArrowLeft size={15}/>Back to sounds</Link>
    {signInPrompt&&<SignInPrompt message="Guest mode can listen to generated beats, but export requires an account." onClose={()=>setSignInPrompt(false)}/>}
  </main>;
}
function BeatsPage(){
  const {generatedBeatId,setGeneratedBeatId}=useSession();
  const [beats,setBeats]=useState<BeatSummary[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [downloading,setDownloading]=useState('');
  const [deleting,setDeleting]=useState('');
  const [beatToDelete,setBeatToDelete]=useState<BeatSummary|null>(null);
  const [reload,setReload]=useState(0);
  useEffect(()=>{const controller=new AbortController();beatService.list(controller.signal).then(setBeats).catch(reason=>{if(!(reason instanceof DOMException&&reason.name==='AbortError'))setError(serviceErrorMessage(reason));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[reload]);
  const download=async(beat:BeatSummary)=>{setDownloading(beat.id);setError('');try{window.location.assign(await beatService.getDownloadUrl(beat.id));}catch(reason){setError(serviceErrorMessage(reason));}finally{setDownloading('');}};
  const deleteBeat=async()=>{if(!beatToDelete)return;setDeleting(beatToDelete.id);setError('');try{await beatService.delete(beatToDelete.id);setBeats(current=>current.filter(beat=>beat.id!==beatToDelete.id));if(generatedBeatId===beatToDelete.id)setGeneratedBeatId(null);setBeatToDelete(null);}catch(reason){setError(serviceErrorMessage(reason));}finally{setDeleting('');}};
  const formatDate=(value:string)=>value?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'Date unavailable';
  return <main className="page beats-page"><PageHeader title="My beats" description="Reopen, monitor, and download beats saved to your account."><button className="button secondary" disabled={loading} onClick={()=>{setLoading(true);setError('');setReload(value=>value+1);}}><RefreshCw size={16}/>{loading?'Loading…':'Refresh'}</button></PageHeader>
    {error&&<p className="service-message error" role="alert">{error}</p>}
    {loading?<p className="beats-empty" role="status">Loading your beats…</p>:beats.length===0?<p className="beats-empty">You have not created any beats yet.</p>:<div className="beats-list">{beats.map(beat=><article className="beat-history-card" key={beat.id}>
      <div className="beat-history-main"><div><span className={`beat-status status-${beat.status}`}>{beat.status}</span><h2>{beat.name}</h2></div><p>{formatDate(beat.createdAt)}</p></div>
      <dl className="beat-history-meta"><div><dt>Tempo</dt><dd>{beat.tempo?`${beat.tempo} BPM`:'—'}</dd></div><div><dt>Genre</dt><dd>{beat.genre||'—'}</dd></div><div><dt>Duration</dt><dd>{beat.durationSeconds?`${beat.durationSeconds.toFixed(1)} sec`:'—'}</dd></div></dl>
      {beat.error&&<p className="service-message error">{beat.error}</p>}
      <div className="beat-history-actions"><button className="button secondary beat-delete-button" onClick={()=>setBeatToDelete(beat)}><Trash2 size={16}/>Delete</button>{beat.status!=='failed'&&<Link className="button secondary" to={`/beat?id=${encodeURIComponent(beat.id)}`}>{beat.status==='completed'?'Open beat':'View progress'}</Link>}{beat.status==='completed'&&<button className="button primary" disabled={downloading===beat.id} onClick={()=>download(beat)}><ArrowDownToLine size={16}/>{downloading===beat.id?'Preparing…':'Download WAV'}</button>}</div>
    </article>)}</div>}
    {beatToDelete&&<Modal title="Delete beat" onClose={()=>{if(!deleting)setBeatToDelete(null);}}><p className="muted">Permanently delete “{beatToDelete.name}” and its generated audio?</p><div className="modal-actions"><button className="button secondary" disabled={Boolean(deleting)} onClick={()=>setBeatToDelete(null)}>Cancel</button><button className="button beat-delete-confirm" disabled={Boolean(deleting)} onClick={deleteBeat}><Trash2 size={16}/>{deleting?'Deleting…':'Delete beat'}</button></div></Modal>}
  </main>;
}
function HowTo() {
  return <main className="page how-to-page"><PageHeader title="How to use Encore" description="A quick guide to turning everyday sounds into a generated beat."/><section className="how-to-panel">
    <ol className="how-to-steps">
      <li><span>1</span><div><h2>Choose your sounds</h2><p>Pick up to four community samples, or sign in to record and use your own. Preview each sound before adding it.</p></div></li>
      <li><span>2</span><div><h2>Set the beat</h2><p>Confirm how each sound should be used, then choose the tempo, duration, and musical style.</p></div></li>
      <li><span>3</span><div><h2>Generate and listen</h2><p>Encore builds the beat and shows its progress. When it is ready, play it back and—when signed in—download the finished WAV.</p></div></li>
    </ol>
    <div className="how-to-cta"><p>Ready to start?</p><Link className="button primary" to="/library"><AudioLines size={18}/>Create a beat</Link></div>
  </section></main>;
}
function Profile() {
  const {signOut}=useSession();
  const navigate=useNavigate();
  const [username,setUsername]=useState('');
  const [email,setEmail]=useState('');
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState('');
  const [error,setError]=useState('');
  const run=async(label:string,operation:()=>Promise<unknown>)=>{setBusy(label);setError('');try{await operation();}catch(reason){setError(serviceErrorMessage(reason));}finally{setBusy('');}};
  useEffect(()=>{let current=true;profileService.get().then(profile=>{if(current){setUsername(profile.username);setEmail(profile.email);}}).catch(reason=>{if(current)setError(serviceErrorMessage(reason));}).finally(()=>{if(current)setLoading(false);});return()=>{current=false;};},[]);
  return <main className="page"><PageHeader title="Profile" description="Manage your profile and account settings."/><section className="panel profile-panel">
    {loading?<p className="muted" role="status">Loading profile…</p>:<><div className="form-stack"><label>Username<input value={username} onChange={event=>setUsername(event.target.value)}/></label><label>Email address<input value={email} readOnly aria-readonly="true"/><span className="field-help">Email is managed by your Google account.</span></label>
      <div className="account-help"><LockKeyhole size={20}/><div><strong>Password & account security</strong><p>Manage your password through Google.</p></div></div>
      <button className="button primary" disabled={busy==='save'||!username.trim()} onClick={()=>run('save',()=>profileService.update({username:username.trim()}))}>{busy==='save'?'Saving…':'Save changes'}</button>
      {error&&<p className="service-message error" role="alert">{error}</p>}
    </div><div className="profile-signout"><button className="button secondary" disabled={busy==='signout'} onClick={()=>run('signout',async()=>{await signOut();navigate('/login',{replace:true});})}><LogOut size={16}/>{busy==='signout'?'Signing out…':'Sign out'}</button></div></>}
  </section></main>;
}
