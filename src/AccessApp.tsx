import {ApportionmentsManager} from './ApportionmentsManager';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ApiError,request} from './api';
import {PoolsManager} from './PoolsManager';
import {PaymentsManager} from './PaymentsManager';
import {ConferenceManager} from './ConferenceManager';
type SessionView={organizer:{id:string;name:string;email:string};expiresAt:string;idleExpiresAt:string;csrfToken:string};
type Screen='login'|'recover'|'reset'|'sent'|'done'|'account'|'loading';
export function AccessApp(){
  const [initialPath]=useState(window.location.pathname);
  const [token]=useState(()=>{const t=new URLSearchParams(window.location.hash.slice(1)).get('token');if(t)window.history.replaceState(null,'',window.location.pathname);return t;});
  const management=initialPath==='/boloes'||initialPath.startsWith('/boloes/');
  const [screen,setScreen]=useState<Screen>(initialPath==='/conta'||management?'loading':initialPath==='/recuperar'?'recover':initialPath==='/redefinir'?'reset':'login');
  const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[confirmation,setConfirmation]=useState('');
  const [session,setSession]=useState<SessionView|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[fields,setFields]=useState<Record<string,string>>({}),[seconds,setSeconds]=useState(0);
  const lastActivity=useRef(Date.now());
  const sessionRef=useRef(session);sessionRef.current=session;
  function expired(){setSession(null);setScreen('login');setPassword('');setError('Sua sessão expirou ou foi encerrada. Entre novamente.');window.history.replaceState(null,'','/entrar');}
  function authenticated(view:SessionView){setSession(view);setScreen('account');setPassword('');lastActivity.current=Date.now();window.history.replaceState(null,'',management?initialPath:'/conta');}
  useEffect(()=>{
    if(initialPath!=='/conta'&&!management)return;
    let active=true;
    void request<SessionView>('GET','session').then(view=>{if(active)authenticated(view);}).catch(e=>{if(active){setScreen('login');setError((e as Error).message);}});
    return()=>{active=false;};
  },[initialPath,management]);
  useEffect(()=>{if(seconds<=0)return;const t=window.setTimeout(()=>setSeconds(v=>v-1),1000);return()=>window.clearTimeout(t);},[seconds]);
  useEffect(()=>{
    if(!session)return;
    let active=true;
    const deadline=Math.min(Date.parse(session.expiresAt),Date.parse(session.idleExpiresAt));
    const timer=window.setTimeout(expired,Math.max(0,deadline-Date.now()));
    async function activity(){
      if(document.visibilityState!=='visible'||Date.now()-lastActivity.current<60000)return;
      lastActivity.current=Date.now();
      try{const view=await request<SessionView>('POST','session/activity',undefined,session!.csrfToken);if(active)setSession(view);}
      catch(e){if(active){if((e as ApiError).status===401)expired();else setError((e as Error).message);}}
    }
    window.addEventListener('pointerdown',activity);window.addEventListener('keydown',activity);
    return()=>{active=false;window.clearTimeout(timer);window.removeEventListener('pointerdown',activity);window.removeEventListener('keydown',activity);};
  },[session]);
  async function perform(action:()=>Promise<void>){
    setBusy(true);setError('');setFields({});
    try{await action();}catch(e){const failure=e as ApiError;setError(failure.message);setFields(failure.fields??{});setSeconds(failure.retryAfter??0);if(failure.status===401&&session)expired();}finally{setBusy(false);}
  }
  function submit(e:FormEvent){
    e.preventDefault();
    if(screen==='reset'&&password!==confirmation){setError('As senhas devem ser iguais.');return;}
    void perform(async()=>{
      if(screen==='login')authenticated(await request<SessionView>('POST','session',{email,password}));
      else if(screen==='recover'){await request('POST','password-reset-requests',{email});setScreen('sent');setSeconds(60);}
      else {await request('POST','password-resets',{token,password,passwordConfirmation:confirmation});setPassword('');setConfirmation('');setScreen('done');}
    });
  }
  function logout(){void perform(async()=>{await request('DELETE','session',undefined,session!.csrfToken);setSession(null);setScreen('login');window.history.replaceState(null,'','/entrar');});}
  function refreshUsage(){const expected=sessionRef.current?.csrfToken;void request<SessionView>('GET','session').then(view=>{if(sessionRef.current?.csrfToken===expected)setSession(view);}).catch(e=>{if((e as ApiError).status===401&&sessionRef.current?.csrfToken===expected)expired();});}
  if(screen==='account'&&session&&management)return <main className="management"><header className="management-header"><a className="brand" href="/boloes">TurmaBolão</a><nav><a href="/conta">Sua conta</a><button className="text-button" disabled={busy} onClick={logout}>{busy?'Saindo…':'Sair da conta'}</button></nav></header>{error&&<div role="alert" className="alert">{error}</div>}{['apuracao','apuracoes'].includes(initialPath.split('/')[3])?<ApportionmentsManager key={initialPath.split('/')[2]} poolId={initialPath.split('/')[2]} csrf={session.csrfToken} onUnauthorized={expired} onUsage={refreshUsage}/>:['conferencia','composicoes'].includes(initialPath.split('/')[3])?<ConferenceManager key={initialPath.split('/')[2]} poolId={initialPath.split('/')[2]} csrf={session.csrfToken} onUnauthorized={expired} onUsage={refreshUsage}/>:initialPath.split('/')[3]==='participacoes'?<PaymentsManager key={initialPath.split('/')[2]} poolId={initialPath.split('/')[2]} csrf={session.csrfToken} onUnauthorized={expired} onUsage={refreshUsage}/>:<PoolsManager csrf={session.csrfToken} onUnauthorized={expired} onUsage={refreshUsage}/>}</main>;
  const titles:Record<Screen,string>={login:'Entre na sua conta',recover:'Recupere seu acesso',reset:'Defina uma nova senha',sent:'Confira seu e-mail',done:'Senha atualizada!',account:'Sua conta',loading:'Conferindo seu acesso…'};
  return <main className="page"><section className="intro"><a className="brand" href="/"><span className="brand-mark" aria-hidden="true">✦</span><span>Turma<span>Bolão</span></span></a><div className="intro-copy"><span className="eyebrow">A turma te espera</span><h1>Seu bolão,<br/>sem complicação.</h1><p>Um lugar para reunir a turma e manter tudo organizado.</p></div></section><section className="form-panel"><div className="card"><span className="eyebrow">Seu acesso</span><h2>{titles[screen]}</h2>
    {error&&<div role="alert" className="alert">{error}</div>}
    {screen==='account'&&session?<><p>Olá, {session.organizer.name}!</p><p>{session.organizer.email}</p><a className="button" href="/boloes">Meus bolões</a><button className="button secondary" disabled={busy} onClick={logout}>{busy?'Saindo…':'Sair da conta'}</button></>:screen==='loading'?<p role="status">Aguarde um instante.</p>:screen==='done'?<><p>Entre novamente usando sua nova senha.</p><a className="button" href="/entrar">Ir para o login</a></>:screen==='sent'?<><p>Se a solicitação puder ser atendida, enviaremos as instruções ao e-mail informado.</p><p>O link vale por 30 minutos. Confira também a caixa de spam.</p><button className="button secondary" disabled={seconds>0} onClick={()=>{setScreen('recover');setError('');}}>{seconds>0?'Reenviar em '+seconds+'s':'Solicitar outro link'}</button><a className="text-button" href="/entrar">Voltar ao login</a></>:screen==='reset'&&!token?<><p role="status">Não encontramos o link de recuperação. Solicite outro para continuar.</p><a className="button" href="/recuperar">Solicitar novo link</a></>:<form onSubmit={submit}>
      {screen!=='reset'&&<><label htmlFor="access-email">{screen==='recover'?'E-mail de recuperação':'E-mail'}</label><input id="access-email" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} aria-invalid={!!fields.email}/>{fields.email&&<small className="field-error">{fields.email}</small>}</>}
      {screen!=='recover'&&<><label htmlFor="access-password">{screen==='reset'?'Nova senha':'Senha'}</label><input id="access-password" type="password" required autoComplete={screen==='reset'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} aria-invalid={!!fields.password}/>{screen==='reset'&&<small>De 8 a 64 caracteres, com maiúscula, número e caractere especial.</small>}{fields.password&&<small className="field-error">{fields.password}</small>}</>}
      {screen==='reset'&&<><label htmlFor="access-confirmation">Confirme a nova senha</label><input id="access-confirmation" type="password" required autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} aria-invalid={!!fields.passwordConfirmation}/>{fields.passwordConfirmation&&<small className="field-error">{fields.passwordConfirmation}</small>}<a className="text-button" href="/recuperar">Solicitar novo link</a></>}
      <button className="button" disabled={busy||seconds>0}>{busy?'Aguarde…':seconds>0?'Tente em '+seconds+'s':screen==='login'?'Entrar':screen==='recover'?'Enviar instruções':'Salvar nova senha'}</button>
      {screen==='login'?<><a className="text-button" href="/recuperar">Esqueci minha senha</a><a className="text-button" href="/cadastro">Criar uma conta</a></>:<a className="text-button" href="/entrar">Voltar ao login</a>}
    </form>}
    </div></section></main>;
}
