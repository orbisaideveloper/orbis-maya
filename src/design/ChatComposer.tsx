import Safety from "../Safety"
import type {Message,ProfileChoice} from "../chat/session"
import { useEffect, useRef, useState,type ReactNode } from 'react'
import { useLocale } from '../i18n'
import { ui } from './copy'
import Icon from './Icon'
import MessageText from '../chat/MessageText'
import {useDictation} from './useDictation'
const labels={
  bn:{mic:'মাইক চালু করুন',stop:'কথা বলা শেষ — Stop',send:'পাঠান',listening:'শুনছি… শেষ হলে Stop চাপুন।',unsupported:'এই ব্রাউজারে ভয়েস ইনপুট নেই। কিবোর্ডে লিখতে পারেন।',error:'ভয়েস ইনপুট চালু হয়নি। অনুমতি ও সংযোগ দেখে আবার মাইক চাপুন।',ready:'লেখা দেখে প্রয়োজনে সংশোধন করুন। প্রস্তুত হলে পাঠান চাপুন।'},
  en:{mic:'Start microphone',stop:'Stop dictation',send:'Send',listening:'Listening… press Stop when finished.',unsupported:'Voice input is unavailable in this browser. You can type instead.',error:'Voice input failed. Check permission and connection, then try again.',ready:'Review and edit your text. Press Send when ready.'},
  hi:{mic:'माइक शुरू करें',stop:'बोलना रोकें',send:'भेजें',listening:'सुन रहे हैं… समाप्त होने पर Stop दबाएँ।',unsupported:'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। आप टाइप कर सकते हैं।',error:'वॉइस इनपुट शुरू नहीं हुआ। अनुमति और कनेक्शन जाँचकर फिर प्रयास करें।',ready:'टेक्स्ट जाँचें और सुधारें। तैयार होने पर भेजें दबाएँ।'},
}
export default function ChatComposer({messages=[],mode='chat',value,onChange,onSend,disabled=false,inputLabel,children,progress,attachmentControl,onProfileChoice}:Readonly<{messages?:readonly Message[];onProfileChoice?:(choice:ProfileChoice)=>void;mode?:'chat'|'dream';value?:string;onChange?:(value:string)=>void;onSend?:()=>void;disabled?:boolean;inputLabel?:string;children?:ReactNode;progress?:ReactNode;attachmentControl?:ReactNode}>){
  const locale=useLocale(),copy=ui(locale),label=labels[locale]
  const [localDraft,setLocalDraft]=useState('')
  const draft=value??localDraft
  function setDraft(next:string){setLocalDraft(next);onChange?.(next)}
  const dream=mode==='dream',maxLength=dream?8000:4000,heading=dream?copy.writeDream:copy.ask
  const voice=useDictation({draft,setDraft,maxLength,locale,label})
  return <section className="glass inner-panel chat-panel" aria-label={dream?copy.dream:copy.conversation}>
    <ChatTranscript messages={messages} mode={mode} heading={heading} pending={copy.pending} canSend={!!onSend} progress={progress} disabled={disabled||voice.listening} onProfileChoice={onProfileChoice}>{children}</ChatTranscript>
    <ComposerControls value={draft} onChange={setDraft} onSend={onSend} disabled={disabled} inputLabel={inputLabel??heading} placeholder={dream?copy.dreamPlaceholder:copy.askPlaceholder} maxLength={maxLength} attachmentControl={attachmentControl} voice={voice} label={label} pending={copy.pending}/>
  </section>
}

function useChatAnchor(messages:readonly Message[],mode:'chat'|'dream',progress?:ReactNode){
  const conversation=useRef<HTMLDivElement>(null),turnSpace=useRef<HTMLDivElement>(null)
  const anchoredQuestion=useRef<string|undefined>(undefined)
  const latestQuestion=messages.findLast(message=>message.role==='user')?.id
  useEffect(()=>{
    if(mode!=='chat'||!latestQuestion)return
    const viewport=conversation.current!,space=turnSpace.current!
    const question=Array.from(viewport.querySelectorAll<HTMLElement>('[data-question-id]')).find(node=>node.dataset.questionId===latestQuestion)
    if(!question)return
    // Reserve room beneath this turn so even a short answer keeps its question
    // at the top. Do not scroll again when the assistant answer arrives.
    const questionTop=question.getBoundingClientRect().top
    space.style.height=`${Math.max(0,viewport.clientHeight-(space.getBoundingClientRect().top-questionTop)-24)}px`
    if(anchoredQuestion.current!==latestQuestion){
      viewport.scrollTop+=questionTop-viewport.getBoundingClientRect().top
      anchoredQuestion.current=latestQuestion
    }
  },[latestQuestion,mode,messages,progress])
  return {conversation,turnSpace}
}

function ChatTranscript({messages,mode,heading,pending,canSend,children,progress,disabled,onProfileChoice}:Readonly<{messages:readonly Message[];mode:'chat'|'dream';heading:string;pending:string;canSend:boolean;children?:ReactNode;progress?:ReactNode;disabled:boolean;onProfileChoice?:(choice:ProfileChoice)=>void}>){
  const {conversation,turnSpace}=useChatAnchor(messages,mode,progress)
  return <div className="chat-conversation" ref={conversation}>
    {messages.length===0&&!children&&<><h2>{heading}</h2>{!canSend&&<p>{pending}</p>}</>}
    {messages.map(message=><ChatTurn key={message.id} message={message} disabled={disabled} onProfileChoice={onProfileChoice}/>)}
    {children}{progress&&<output className="maya-thinking">{progress}</output>}
    {mode==='chat'&&messages.length>0&&<div ref={turnSpace} className="chat-turn-space" aria-hidden="true"/>}
  </div>
}

function ComposerControls({value,onChange,onSend,disabled,inputLabel,placeholder,maxLength,attachmentControl,voice,label,pending}:Readonly<{value:string;onChange:(value:string)=>void;onSend?:()=>void;disabled:boolean;inputLabel:string;placeholder:string;maxLength:number;attachmentControl?:ReactNode;voice:ReturnType<typeof useDictation>;label:typeof labels.en;pending:string}>){
  const input=useRef<HTMLTextAreaElement>(null),{listening,status,start,stop}=voice
  useEffect(()=>{const field=input.current!;field.style.height='38px';field.style.height=`${Math.min(130,field.scrollHeight)}px`},[value])
  return <><div className={`chat-composer${attachmentControl?' has-attachments':''}`}>
    {attachmentControl}
    <textarea ref={input} rows={1} maxLength={maxLength} disabled={disabled} aria-label={inputLabel} placeholder={placeholder} value={value} readOnly={listening} onChange={event=>onChange(event.target.value)}/>
    <button type="button" aria-label={listening?label.stop:label.mic} aria-pressed={listening} disabled={disabled} onClick={listening?stop:start}><Icon name={listening?'stop':'mic'}/></button>
    <button type="button" disabled={disabled||listening||!onSend||!value.trim()} onClick={onSend} aria-label={label.send} title={onSend?label.send:pending}><Icon name="send"/></button>
  </div>{(status||!onSend)&&<output className="voice-status status-message">{status||label.ready}</output>}</>
}

function ChatTurn({message,disabled,onProfileChoice}:Readonly<{message:Message;disabled:boolean;onProfileChoice?:(choice:ProfileChoice)=>void}>){
  return <article className="chat-message" data-role={message.role} data-question-id={message.role==='user'?message.id:undefined}>
    {message.role==='user'?<p>{message.text}</p>:<><MessageText value={message.text}/>
      <ProfileChoices choices={message.profileChoices} disabled={disabled} onPick={onProfileChoice}/>
      <MessageActions value={message.text} report={<Safety report reference={message.reference}/>}/>
    </>}
  </article>
}

function ProfileChoices({choices,disabled,onPick}:Readonly<{choices?:readonly ProfileChoice[];disabled:boolean;onPick?:(choice:ProfileChoice)=>void}>){
  if(!choices?.length||!onPick)return null
  return <div className="profile-choices">{choices.map(choice=><button key={choice.id} type="button" disabled={disabled} onClick={()=>onPick(choice)}>{choice.name}{choice.relation?` (${choice.relation})`:''}</button>)}</div>
}

export function MessageActions({value,report}:Readonly<{value:string;report?:ReactNode}>){
  const locale=useLocale()
  const labels={bn:{like:'ভালো লেগেছে',dislike:'ভালো লাগেনি',copy:'কপি করুন',copied:'কপি হয়েছে',failed:'কপি হয়নি — লেখাটি নির্বাচন করে কপি করুন।'},en:{like:'Like',dislike:'Dislike',copy:'Copy',copied:'Copied',failed:'Copy failed. Select the text to copy.'},hi:{like:'पसंद आया',dislike:'पसंद नहीं आया',copy:'कॉपी करें',copied:'कॉपी हो गया',failed:'कॉपी नहीं हुआ। टेक्स्ट चुनकर कॉपी करें।'}}[locale]
  const [vote,setVote]=useState<'like'|'dislike'|null>(null),[status,setStatus]=useState('')
  async function copy(){try{await navigator.clipboard.writeText(value);setStatus(labels.copied)}catch{setStatus(labels.failed)}}
  return <><div className="message-actions">
    <button type="button" aria-label={labels.like} aria-pressed={vote==='like'} onClick={()=>setVote(vote==='like'?null:'like')}><Icon name="like"/></button>
    <button type="button" aria-label={labels.dislike} aria-pressed={vote==='dislike'} onClick={()=>setVote(vote==='dislike'?null:'dislike')}><Icon name="dislike"/></button>
    <button type="button" aria-label={labels.copy} onClick={()=>{void copy()}}><Icon name="copy"/></button>
    <output>{status}</output>
  </div>{vote==='dislike'&&report?<div className="compact-feedback">{report}</div>:null}</>
}
