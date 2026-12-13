import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { supabase } from './lib/supabase';
import { isSoundCategory, type SoundCategory, type SoundView } from './model';
import { ServiceNotConfiguredError, serviceErrorMessage, setAccessTokenProvider, soundService } from './services';

type AccessMode='loading'|'signedOut'|'guest'|'member';
interface PendingGuestBeat { id:string; token:string }
interface SessionContextValue {
  mode:AccessMode;
  guest:boolean;
  member:boolean;
  selectedSounds:SoundView[];
  soundCategories:Record<string,SoundCategory>;
  classifyingSounds:boolean;
  classificationError:string;
  pendingGuestBeat:PendingGuestBeat|null;
  generatedBeatId:string|null;
  welcomeOpen:boolean;
  enterGuest():void;
  signIn(returnTo:string):Promise<void>;
  signOut():Promise<void>;
  toggleSound(sound:SoundView):boolean;
  updateSelectedSound(sound:SoundView):void;
  removeSound(id:string):void;
  setSoundCategory(soundId:string,category:SoundCategory):void;
  prepareParameters():Promise<boolean>;
  setPendingGuestBeat(value:PendingGuestBeat|null):void;
  setGeneratedBeatId(value:string|null):void;
  consumeReturnTo():string;
  dismissWelcome():void;
}

const ACCESS_KEY='encore-access-mode';
const SOUNDS_KEY='encore-selected-sounds';
const CATEGORIES_KEY='encore-sound-categories';
const PENDING_BEAT_KEY='encore-pending-guest-beat';
const GENERATED_BEAT_KEY='encore-generated-beat-id';
const RETURN_TO_KEY='encore-post-login-return';

function readSelected():SoundView[]{
  try{const value=JSON.parse(sessionStorage.getItem(SOUNDS_KEY)??'[]');return Array.isArray(value)?value.filter(item=>item&&typeof item.id==='string').slice(0,4):[];}catch{return [];}
}
function readCategories():Record<string,SoundCategory>{
  try{const value=JSON.parse(sessionStorage.getItem(CATEGORIES_KEY)??'{}');if(!value||typeof value!=='object'||Array.isArray(value))return {};return Object.fromEntries(Object.entries(value).filter((entry):entry is [string,SoundCategory]=>isSoundCategory(entry[1])));}catch{return {};}
}
function readPending():PendingGuestBeat|null{
  try{const value=JSON.parse(sessionStorage.getItem(PENDING_BEAT_KEY)??'null');return value&&typeof value.id==='string'&&typeof value.token==='string'?value:null;}catch{return null;}
}

const SessionContext=createContext<SessionContextValue|null>(null);

export function SessionProvider({children}:{children:ReactNode}){
  const [mode,setMode]=useState<AccessMode>('loading');
  const [selectedSounds,setSelectedSounds]=useState<SoundView[]>(readSelected);
  const [soundCategories,setCategoriesState]=useState<Record<string,SoundCategory>>(readCategories);
  const [classifyingSounds,setClassifyingSounds]=useState(false);
  const [classificationError,setClassificationError]=useState('');
  const [pendingGuestBeat,setPendingBeatState]=useState<PendingGuestBeat|null>(readPending);
  const [generatedBeatId,setGeneratedBeatState]=useState<string|null>(()=>sessionStorage.getItem(GENERATED_BEAT_KEY));
  const [welcomeOpen,setWelcomeOpen]=useState(false);
  const welcomeStorageKeyRef=useRef<string|null>(null);

  const showFirstLoginWelcome=(user:{id:string;created_at?:string;last_sign_in_at?:string})=>{
    const createdAt=Date.parse(user.created_at??'');const lastSignInAt=Date.parse(user.last_sign_in_at??'');
    const firstLogin=Number.isFinite(createdAt)&&Number.isFinite(lastSignInAt)&&Math.abs(lastSignInAt-createdAt)<300_000;
    const storageKey=`encore-welcome-seen:${user.id}`;welcomeStorageKeyRef.current=storageKey;
    if(firstLogin&&!localStorage.getItem(storageKey))setWelcomeOpen(true);
  };

  useEffect(()=>{
    let active=true;
    if(!supabase){
      const stored=sessionStorage.getItem(ACCESS_KEY);
      setMode(stored==='guest'?'guest':'signedOut');
      return;
    }
    supabase.auth.getSession().then(({data})=>{if(!active)return;if(data.session){sessionStorage.setItem(ACCESS_KEY,'member');showFirstLoginWelcome(data.session.user);setMode('member');}else{setMode(sessionStorage.getItem(ACCESS_KEY)==='guest'?'guest':'signedOut');}});
    const {data}=supabase.auth.onAuthStateChange((_event,session)=>{if(!active)return;if(session){sessionStorage.setItem(ACCESS_KEY,'member');showFirstLoginWelcome(session.user);setMode('member');}else if(sessionStorage.getItem(ACCESS_KEY)!=='guest'){sessionStorage.removeItem(ACCESS_KEY);setMode('signedOut');}});
    return()=>{active=false;data.subscription.unsubscribe();};
  },[]);

  useEffect(()=>{setAccessTokenProvider(async()=>{if(!supabase)return undefined;return (await supabase.auth.getSession()).data.session?.access_token;});},[mode]);
  useEffect(()=>{sessionStorage.setItem(SOUNDS_KEY,JSON.stringify(selectedSounds));},[selectedSounds]);
  useEffect(()=>{sessionStorage.setItem(CATEGORIES_KEY,JSON.stringify(soundCategories));},[soundCategories]);

  const setPendingGuestBeat=(value:PendingGuestBeat|null)=>{setPendingBeatState(value);if(value)sessionStorage.setItem(PENDING_BEAT_KEY,JSON.stringify(value));else sessionStorage.removeItem(PENDING_BEAT_KEY);};
  const updateGeneratedBeatId=(value:string|null)=>{setGeneratedBeatState(value);if(value)sessionStorage.setItem(GENERATED_BEAT_KEY,value);else sessionStorage.removeItem(GENERATED_BEAT_KEY);};
  const invalidateGeneratedBeat=()=>{updateGeneratedBeatId(null);setPendingGuestBeat(null);};
  const value=useMemo<SessionContextValue>(()=>({
    mode,guest:mode==='guest',member:mode==='member',selectedSounds,soundCategories,classifyingSounds,classificationError,pendingGuestBeat,generatedBeatId,welcomeOpen,
    enterGuest(){sessionStorage.setItem(ACCESS_KEY,'guest');welcomeStorageKeyRef.current=null;setWelcomeOpen(true);setMode('guest');setSelectedSounds([]);setCategoriesState({});invalidateGeneratedBeat();},
    async signIn(returnTo){if(!supabase)throw new ServiceNotConfiguredError('Supabase Google sign-in');sessionStorage.setItem(RETURN_TO_KEY,returnTo);const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:`${window.location.origin}/login`}});if(error)throw error;},
    async signOut(){if(supabase&&mode==='member'){const {error}=await supabase.auth.signOut();if(error)throw error;}sessionStorage.removeItem(ACCESS_KEY);sessionStorage.removeItem(SOUNDS_KEY);sessionStorage.removeItem(CATEGORIES_KEY);setSelectedSounds([]);setCategoriesState({});setWelcomeOpen(false);invalidateGeneratedBeat();setMode('signedOut');},
    toggleSound(sound){setClassificationError('');if(selectedSounds.some(item=>item.id===sound.id)){setSelectedSounds(current=>current.filter(item=>item.id!==sound.id));setCategoriesState(current=>{const next={...current};delete next[sound.id];return next;});invalidateGeneratedBeat();return true;}if(selectedSounds.length>=4)return false;setSelectedSounds(current=>[...current,sound]);invalidateGeneratedBeat();return true;},
    updateSelectedSound(sound){setSelectedSounds(current=>current.map(item=>item.id===sound.id?sound:item));},
    removeSound(id){setClassificationError('');setSelectedSounds(current=>current.filter(item=>item.id!==id));setCategoriesState(current=>{const next={...current};delete next[id];return next;});invalidateGeneratedBeat();},
    setSoundCategory(soundId,category){setCategoriesState(current=>({...current,[soundId]:category}));invalidateGeneratedBeat();},
    async prepareParameters(){const missing=selectedSounds.filter(sound=>!soundCategories[sound.id]);if(!missing.length){setClassificationError('');return true;}setClassifyingSounds(true);setClassificationError('');try{const classified=await Promise.all(missing.map(async sound=>[sound.id,await soundService.classify(sound.id)] as const));setCategoriesState(current=>({...current,...Object.fromEntries(classified)}));return true;}catch(reason){setClassificationError(serviceErrorMessage(reason));return false;}finally{setClassifyingSounds(false);}},
    setPendingGuestBeat,
    setGeneratedBeatId:updateGeneratedBeatId,
    consumeReturnTo(){const route=sessionStorage.getItem(RETURN_TO_KEY)||'/library';sessionStorage.removeItem(RETURN_TO_KEY);return route.startsWith('/')?route:'/library';},
    dismissWelcome(){if(welcomeStorageKeyRef.current)localStorage.setItem(welcomeStorageKeyRef.current,'1');setWelcomeOpen(false);},
  }),[classificationError,classifyingSounds,generatedBeatId,mode,pendingGuestBeat,selectedSounds,soundCategories,welcomeOpen]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(){const value=useContext(SessionContext);if(!value)throw new Error('useSession must be used within SessionProvider');return value;}
