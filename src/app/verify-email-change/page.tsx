"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {MailCheck,ArrowLeft} from "lucide-react";
import {authApi} from "@/lib/api";

export default function VerifyEmailChangePage(){
 const [state,setState]=useState<"loading"|"done"|"error">("loading");
 const [message,setMessage]=useState("");
 useEffect(()=>{
  const token=new URLSearchParams(window.location.search).get("token");
  if(!token){setState("error");setMessage("This verification link is incomplete. Request a new one from your account settings.");return;}
  authApi.confirmEmailChange(token).then(r=>{setState("done");setMessage(r?.message||"Email updated successfully.");}).catch(e=>{setState("error");setMessage(e?.message||"This verification link is invalid or has expired.");});
 },[]);
 return <main className="m-recovery ac-recovery"><div className="ac-recovery-icon"><MailCheck size={25}/></div><p className="m-eyebrow">Acadivo / Account email</p><h1>{state==="done"?"Email confirmed.":state==="error"?"Link not valid.":"Confirming your email…"}</h1><p className="m-body">{state==="loading"?"Please wait while we verify your new sign-in email.":message}</p>{state!=="loading"&&<Link className="ac-recovery-back" href="/login"><ArrowLeft size={15}/> Back to sign in</Link>}</main>;
}
