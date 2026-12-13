"use client";
import {useEffect,useState} from "react";
import {authApi} from "@/lib/api";
import {useAuth} from "@/lib/auth-context";

const inputClass="mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus:border-red-600 focus:outline-none focus:ring-2 focus:ring-red-600/20";
const primaryClass="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60";
const secondaryClass="rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-60";

export default function AccountSecurity(){
 const {user,refreshUser}=useAuth();
 const [pw,setPw]=useState({currentPassword:"",newPassword:"",confirmPassword:""});
 const [pwBusy,setPwBusy]=useState(false),[pwError,setPwError]=useState(""),[pwDone,setPwDone]=useState("");
 const [em,setEm]=useState({newEmail:"",currentPassword:""});
 const [emBusy,setEmBusy]=useState(false),[emError,setEmError]=useState(""),[emDone,setEmDone]=useState("");
 const [emailConfigured,setEmailConfigured]=useState<boolean|null>(null);
 useEffect(()=>{authApi.emailStatus().then(r=>setEmailConfigured(!!r?.data?.configured)).catch(()=>setEmailConfigured(false));},[]);

 async function submitPassword(e:React.FormEvent){
  e.preventDefault();setPwBusy(true);setPwError("");setPwDone("");
  try{const res=await authApi.changePassword(pw);setPwDone(res?.message||"Password changed successfully.");setPw({currentPassword:"",newPassword:"",confirmPassword:""});await refreshUser();}
  catch(err:any){setPwError(err.message||"Could not change password.");}
  finally{setPwBusy(false);}
 }
 async function submitEmail(e:React.FormEvent){
  e.preventDefault();setEmBusy(true);setEmError("");setEmDone("");
  try{const res=await authApi.changeEmail(em);setEmDone(res?.message||"Verification email sent.");setEm({newEmail:"",currentPassword:""});}
  catch(err:any){setEmError(err.message||"Could not start the email change.");}
  finally{setEmBusy(false);}
 }
 return <div className="grid gap-6 lg:grid-cols-2">
  <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
   <h2 className="text-base font-semibold text-zinc-900">Change password</h2>
   <p className="mt-1 text-sm text-zinc-500">Use 10–72 characters. Changing your password signs out every other device.</p>
   <form onSubmit={submitPassword} className="mt-4 space-y-4">
    {pwError&&<p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{pwError}</p>}
    {pwDone&&<p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{pwDone}</p>}
    <label className="block text-sm font-medium text-zinc-700">Current password<input required type="password" autoComplete="current-password" value={pw.currentPassword} onChange={e=>setPw({...pw,currentPassword:e.target.value})} className={inputClass}/></label>
    <label className="block text-sm font-medium text-zinc-700">New password<input required type="password" autoComplete="new-password" minLength={10} maxLength={72} value={pw.newPassword} onChange={e=>setPw({...pw,newPassword:e.target.value})} className={inputClass}/></label>
    <label className="block text-sm font-medium text-zinc-700">Confirm new password<input required type="password" autoComplete="new-password" minLength={10} maxLength={72} value={pw.confirmPassword} onChange={e=>setPw({...pw,confirmPassword:e.target.value})} className={inputClass}/></label>
    <button disabled={pwBusy} className={primaryClass}>{pwBusy?"Updating…":"Change password"}</button>
   </form>
  </section>
  <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
   <h2 className="text-base font-semibold text-zinc-900">Change sign-in email</h2>
   <p className="mt-1 text-sm text-zinc-500">Current email: <span className="font-medium text-zinc-700">{user?.email||"—"}</span></p>
   {emailConfigured===false?<p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Email changes are unavailable because outgoing email is not configured on this server. Contact your administrator.</p>:<form onSubmit={submitEmail} className="mt-4 space-y-4">
    {emError&&<p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{emError}</p>}
    {emDone&&<p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{emDone}</p>}
    <label className="block text-sm font-medium text-zinc-700">New email<input required type="email" autoComplete="email" value={em.newEmail} onChange={e=>setEm({...em,newEmail:e.target.value})} className={inputClass}/></label>
    <label className="block text-sm font-medium text-zinc-700">Current password<input required type="password" autoComplete="current-password" value={em.currentPassword} onChange={e=>setEm({...em,currentPassword:e.target.value})} className={inputClass}/></label>
    <p className="text-xs text-zinc-500">A verification link is sent to the new address. Your email changes only after you confirm it (link expires in 30 minutes).</p>
    <button disabled={emBusy||emailConfigured===null} className={primaryClass}>{emBusy?"Sending…":"Send verification link"}</button>
   </form>}
  </section>
 </div>;
}
