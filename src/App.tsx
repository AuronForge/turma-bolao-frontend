import {useEffect,useState,type FormEvent} from 'react';
import {ApiError,post} from './api';
import {AccessApp} from './AccessApp';
import {PublicPoolPage} from './PublicPoolPage';
const policy='De 8 a 64 caracteres, com pelo menos uma maiúscula, um número e um caractere especial.';
export function App(){
  if(window.location.pathname.startsWith('/bolao/'))return <PublicPoolPage/>;
  if(['/entrar','/conta','/recuperar','/redefinir'].includes(window.location.pathname)||window.location.pathname.startsWith('/boloes'))return <AccessApp/>;
  return <RegistrationApp/>;
}
function RegistrationApp(){
  const [token]=useState(()=>{const params=new URLSearchParams(window.location.hash.slice(1));const value=params.get('token');if(value)window.history.replaceState(null,'',window.location.pathname);return value;});
  const activationPage=window.location.pathname==='/ativar';
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [phase,setPhase]=useState<'form'|'sent'|'active'>(activationPage?'sent':'form');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[fields,setFields]=useState<Record<string,string>>({}),[seconds,setSeconds]=useState(0);
  useEffect(()=>{if(seconds<=0)return;const id=window.setTimeout(()=>setSeconds(s=>s-1),1000);return()=>window.clearTimeout(id);},[seconds]);
  async function perform(action:()=>Promise<void>,done:()=>void){
    setBusy(true);setError('');setFields({});
    try{await action();done();}catch(e){const failure=e as ApiError;setError(failure.message);setFields(failure.fields??{});setSeconds(failure.retryAfter??0);}finally{setBusy(false);}
  }
  function register(event:FormEvent){
    event.preventDefault();
    if(password!==confirmation){setError('As senhas devem ser iguais.');return;}
    void perform(()=>post('registrations',{name,email,password,passwordConfirmation:confirmation}),()=>{setPassword('');setConfirmation('');setPhase('sent');setSeconds(60);});
  }
  function resend(event:FormEvent){event.preventDefault();void perform(()=>post('activation-requests',{email}),()=>{setPhase('sent');setSeconds(60);});}
  const canActivate=activationPage && token && phase!=='active';
  return <main className="page"><section className="intro" aria-labelledby="brand"><a className="brand" href="/"><span className="brand-mark" aria-hidden="true">✦</span><span id="brand">Turma<span>Bolão</span></span></a><div className="intro-copy"><span className="eyebrow">A turma começa por aqui</span><h1>Seu bolão,<br/>sem complicação.</h1><p>Reúna a turma e organize tudo em um só lugar. Crie sua conta para dar o primeiro passo.</p><ul className="benefits"><li><span aria-hidden="true">✓</span> Seus bolões em um só lugar</li><li><span aria-hidden="true">✓</span> Regras claras para toda a turma</li><li><span aria-hidden="true">✓</span> Mais organização, menos conversa perdida</li></ul></div><p className="signature">Turma reunida. Tudo combinado.</p></section><section className="form-panel"><div className="card">
    {phase==='active'?<><span className="status-icon" aria-hidden="true">✓</span><span className="eyebrow">Tudo certo</span><h2>E-mail confirmado!</h2><p>Sua conta foi ativada. Obrigado por chegar junto.</p><a className="button" href="/">Voltar ao início</a></>:<>
      <span className="eyebrow">{activationPage?'Confirme seu e-mail':'Bem-vindo à turma'}</span><h2>{phase==='form'?'Crie sua conta':activationPage?'Ative sua conta':'Confira seu e-mail'}</h2>
      <p>{phase==='form'?'É rápido. Preencha seus dados para começar.':activationPage?'Use o botão abaixo para confirmar seu endereço.':'Se a solicitação puder ser atendida, enviaremos as instruções ao e-mail informado.'}</p>
      {error&&<div className="alert" role="alert">{error}</div>}
      {canActivate&&<button className="button" disabled={busy} onClick={()=>void perform(()=>post('activations',{token}),()=>setPhase('active'))}>{busy?'Confirmando…':'Confirmar meu e-mail'}</button>}
      {activationPage&&!token&&<div className="alert" role="status">Não encontramos o link de ativação. Solicite um novo e-mail abaixo.</div>}
      {!activationPage&&phase==='form'?<form onSubmit={register}>
        <label htmlFor="name">Seu nome</label><input id="name" name="name" autoComplete="name" value={name} onChange={e=>setName(e.target.value)} required maxLength={120} aria-invalid={!!fields.name}/>{fields.name&&<small className="field-error">{fields.name}</small>}
        <label htmlFor="email">E-mail</label><input id="email" name="email" type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required aria-invalid={!!fields.email}/>{fields.email&&<small className="field-error">{fields.email}</small>}
        <label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required aria-describedby="password-policy" aria-invalid={!!fields.password}/><small id="password-policy">{policy}</small>{fields.password&&<small className="field-error">{fields.password}</small>}
        <label htmlFor="confirmation">Confirme a senha</label><input id="confirmation" name="passwordConfirmation" type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} required aria-invalid={!!fields.passwordConfirmation}/>{fields.passwordConfirmation&&<small className="field-error">{fields.passwordConfirmation}</small>}
        <button className="button" disabled={busy}>{busy?'Criando conta…':'Criar minha conta'}</button><p className="fine-print">Você receberá um link para confirmar seu e-mail.</p>
      </form>:<><p className="note">O link vale por 24 horas. Se não chegar, confira a caixa de spam ou solicite outro.</p><form onSubmit={resend} className="resend"><label htmlFor="resend-email">E-mail para ativação</label><input id="resend-email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/><button className="button secondary" disabled={busy||seconds>0}>{busy?'Solicitando…':seconds>0?'Reenviar em '+seconds+'s':'Reenviar ativação'}</button></form>{!activationPage&&<button className="text-button" onClick={()=>{setPhase('form');setError('');}}>Voltar ao cadastro</button>}</>}
    </>}
    <a className="text-button" href="/entrar">Já tem conta? Entrar</a><p className="privacy-note">Seus dados são usados para identificar sua conta no TurmaBolão.</p>
  </div><footer>Feito para quem gosta de reunir a turma.</footer></section></main>;
}
