import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ApiError,sendParticipation,receiptImage,type ParticipationBody} from './api';
import type {Configuration} from './PublicPoolPage';
type Receipt={id:string;issuedAt:string;participant:ParticipationBody['participant'];poolSnapshot:Configuration;games:{id:string;numbers:number[]}[];totalCents:string;issuedPaymentStatus:'PENDING'};
type Pending={version:1;code:string;key:string;secret:string;body:ParticipationBody};
const rules={MEGA_SENA:{count:6,max:60,label:'Mega-Sena'},LOTOFACIL:{count:15,max:25,label:'Lotofácil'},QUINA:{count:5,max:80,label:'Quina'}};
const money=(value:string)=>{const cents=BigInt(value);return 'R$ '+(cents/100n).toLocaleString('pt-BR')+','+(cents%100n).toString().padStart(2,'0');};
const storageKey=(code:string)=>'tb:participation:'+code;
function stored(code:string):Pending|null{
 try{
  const p=JSON.parse(sessionStorage.getItem(storageKey(code))??'null') as Pending|null;
  if(p&&p.version===1&&p.code===code&&/^[0-9a-f-]{36}$/.test(p.key)&&/^[A-Za-z0-9_-]{43}$/.test(p.secret)&&p.body&&p.body.participant&&['name','email','whatsApp'].every(k=>typeof p.body.participant[k as keyof ParticipationBody['participant']]==='string')&&Array.isArray(p.body.games)&&p.body.games.length>=1&&p.body.games.length<=10&&p.body.games.every(g=>g&&Array.isArray(g.numbers)&&g.numbers.every(Number.isSafeInteger)))return p;
 }catch{/* A missing/corrupt browser draft never authorizes another person's receipt. */}
 return null;
}
function prepare(code:string,body:ParticipationBody):Pending{
 const bytes=crypto.getRandomValues(new Uint8Array(32)),secret=btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 return {version:1,code,key:crypto.randomUUID(),secret,body};
}
function discard(code:string){try{sessionStorage.removeItem(storageKey(code));}catch{/* The next submission must successfully save its new credentials before sending. */}}
const phoneValid=(value:string)=>{const digits=value.replace(/\D/g,''),national=digits.length>11&&digits.startsWith('55')?digits.slice(2):digits;return /^\+?[0-9\s().-]+$/.test(value)&&/^[1-9][0-9][2-9][0-9]{7,8}$/.test(national);};
export function ParticipationForm({publicCode,configuration,accepting,contactAvailable,onConditionsRefresh}:{publicCode:string;configuration:Configuration;accepting:boolean;contactAvailable:boolean;onConditionsRefresh:()=>void}){
 const [pending,setPending]=useState<Pending|null>(()=>stored(publicCode));
 const [participant,setParticipant]=useState<ParticipationBody['participant']>(()=>pending?.body.participant??{name:'',email:'',whatsApp:''});
 const [games,setGames]=useState<number[][]>(()=>pending?.body.games.map(g=>g.numbers)??[[]]),[active,setActive]=useState(0),[review,setReview]=useState(!!pending),[receipt,setReceipt]=useState<Receipt|null>(null);
 const [busy,setBusy]=useState(false),[imageBusy,setImageBusy]=useState(false),[error,setError]=useState(''),[imageError,setImageError]=useState(''),[canCorrect,setCanCorrect]=useState(false),[imageUrl,setImageUrl]=useState(''),[fields,setFields]=useState<Record<string,string>>({});
 const alive=useRef(true),posting=useRef(false),rendering=useRef(false),urlRef=useRef('');
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(urlRef.current)URL.revokeObjectURL(urlRef.current);};},[]);
 const rule=rules[configuration.modality],total=(BigInt(configuration.pricePerGameCents)*BigInt(games.length)).toString();
 function toggle(number:number){setGames(current=>current.map((g,i)=>i===active?(g.includes(number)?g.filter(n=>n!==number):[...g,number].sort((a,b)=>a-b)):g));}
 function check(e:FormEvent){
  e.preventDefault();setError('');setFields({});
  if(!participant.name.trim()||!phoneValid(participant.whatsApp)||!/^\S+@\S+\.\S+$/.test(participant.email.trim())){setError('Revise nome, e-mail e WhatsApp com DDD.');return;}
  if(games.some(g=>g.length!==rule.count)){setError('Cada jogo precisa de '+rule.count+' dezenas.');return;}
  if(new Set(games.map(g=>[...g].sort((a,b)=>a-b).join('-'))).size!==games.length){setError('Há jogos repetidos neste envio. Revise as dezenas.');return;}
  if(BigInt(total)>999999999999999999n){setError('O total ultrapassa o limite deste envio. Reduza a quantidade de jogos.');return;}
  setReview(true);
 }
 async function generate(r:Receipt,credentials:Pending){
  if(rendering.current)return;rendering.current=true;setImageBusy(true);setImageError('');
  try{const blob=await receiptImage(publicCode,r.id,credentials.secret);if(!alive.current)return;const next=URL.createObjectURL(blob);if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current=next;setImageUrl(next);onConditionsRefresh();}
  catch(e){if(alive.current)setImageError((e as Error).message);}finally{rendering.current=false;if(alive.current)setImageBusy(false);}
 }
 async function confirm(){
  if(posting.current)return;posting.current=true;setBusy(true);setError('');setFields({});setCanCorrect(false);
  let credentials=pending;
  if(!credentials){
   try{credentials=prepare(publicCode,{participant:{...participant},games:games.map(numbers=>({numbers:[...numbers]}))});sessionStorage.setItem(storageKey(publicCode),JSON.stringify(credentials));setPending(credentials);}
   catch{setError('Não foi possível preparar a recuperação nesta aba. Verifique se o armazenamento do navegador está disponível.');posting.current=false;setBusy(false);return;}
  }
  try{const r=await sendParticipation<Receipt>(publicCode,credentials.key,credentials.secret,credentials.body);if(!alive.current)return;setReceipt(r);void generate(r,credentials);}
  catch(e){if(alive.current){const failure=e as ApiError;setError(failure.message);setFields(failure.fields??{});setCanCorrect(failure.status===422||(failure.status===409&&['DUPLICATE_GAME','POOL_NOT_OPEN'].includes(failure.code)));if(failure.code==='POOL_NOT_OPEN')onConditionsRefresh();}}
  finally{posting.current=false;if(alive.current)setBusy(false);}
 }
 function correct(){discard(publicCode);setPending(null);setReview(false);setError('');setFields({});setCanCorrect(false);}
 function another(){correct();setReceipt(null);setParticipant({name:'',email:'',whatsApp:''});setGames([[]]);setActive(0);setImageError('');if(urlRef.current)URL.revokeObjectURL(urlRef.current);urlRef.current='';setImageUrl('');}
 if(!accepting&&!pending&&!receipt)return null;
 const digits=configuration.organizerWhatsApp.replace(/\D/g,''),whatsApp=digits.length<=11?'55'+digits:digits;
 return <section className="participation public-card" aria-labelledby="participation-title"><h2 id="participation-title">{receipt?'Seu comprovante':review?'Revise seu envio':'Enviar meus jogos'}</h2>
  {error&&<div role="alert" className="alert">{error}</div>}{Object.values(fields).map((message,i)=><p className="field-error" key={i}>{message}</p>)}
  {receipt?<><p className="notice">Envio registrado. Aguardando confirmação de pagamento.</p><p>Identificador: <strong className="receipt-id">{receipt.id}</strong></p><ReceiptSummary receipt={receipt}/>
    {imageBusy&&<p role="status">Gerando sua imagem…</p>}{imageError&&<div className="alert" role="alert">{imageError}</div>}{!imageBusy&&!imageUrl&&<button className="button" onClick={()=>void generate(receipt,pending!)}>Tentar gerar novamente</button>}
    {imageUrl&&<><img className="receipt-preview" src={imageUrl} alt={'Comprovante de participação '+receipt.id}/><a className="button" href={imageUrl} download={'comprovante-'+receipt.id+'.png'}>Baixar comprovante PNG</a>{contactAvailable?<a className="button secondary" href={'https://wa.me/'+whatsApp+'?text='+encodeURIComponent('Olá! Meu comprovante no TurmaBolão é '+receipt.id+'. Vou encaminhar a imagem e o comprovante de pagamento.')} target="_blank" rel="noopener noreferrer">Continuar no WhatsApp</a>:<p>Atualize as condições acima para consultar o contato atual do organizador.</p>}<p>Baixe o PNG e encaminhe a imagem junto ao comprovante de pagamento.</p></>}
    {accepting&&!imageBusy&&<><p>Antes de iniciar outro envio, guarde o PNG e o identificador. A recuperação deste comprovante será removida desta aba.</p><button className="button secondary" onClick={another}>Fazer outro envio</button></>}
  </>:review?<><p>{pending?'Há um envio preparado nesta aba. A recuperação usa a mesma chave e os mesmos dados, sem duplicar um registro já concluído.':'Confira seus dados e jogos antes de confirmar.'}</p><div className="review-data"><p>{participant.name}<br/>{participant.email}<br/>{participant.whatsApp}</p><GameList games={games}/><p><strong>Total: {money(total)}</strong> · {games.length} {games.length===1?'jogo':'jogos'}</p></div><p>O pagamento será conferido pelo organizador. A participação começa aguardando confirmação.</p><button className="button" disabled={busy} onClick={()=>void confirm()}>{busy?'Consultando envio…':pending?'Tentar recuperar envio':'Confirmar envio'}</button>{(!pending||canCorrect)&&<button className="button secondary" disabled={busy} onClick={correct}>Corrigir dados</button>}</>:<form onSubmit={check}>
   <p>{rule.label}: selecione {rule.count} dezenas de 1 a {rule.max} por jogo. Limite deste bolão: {configuration.maxGamesPerSubmission} jogos por envio.</p><div className="participant-fields">
    <div><label htmlFor="participant-name">Nome completo</label><input id="participant-name" autoComplete="name" maxLength={120} required value={participant.name} onChange={e=>setParticipant(v=>({...v,name:e.target.value}))}/></div>
    <div><label htmlFor="participant-email">Seu e-mail</label><input id="participant-email" autoComplete="email" type="email" maxLength={254} required value={participant.email} onChange={e=>setParticipant(v=>({...v,email:e.target.value}))}/></div>
    <div><label htmlFor="participant-phone">Seu WhatsApp com DDD</label><input id="participant-phone" autoComplete="tel" type="tel" maxLength={32} required value={participant.whatsApp} onChange={e=>setParticipant(v=>({...v,whatsApp:e.target.value}))}/></div>
   </div><p>Não é necessário criar uma conta. Use seu e-mail para identificar os envios neste bolão.</p>
   <div className="game-tabs">{games.map((g,i)=><button type="button" className={'game-tab '+(active===i?'selected':'')} key={i} onClick={()=>setActive(i)} aria-pressed={active===i}>Jogo {i+1} · {g.length}/{rule.count}</button>)}</div>
   <fieldset className="number-picker"><legend>Dezenas do jogo {active+1}</legend><p>Selecionadas: {games[active].length} de {rule.count}</p><div className="number-grid">{Array.from({length:rule.max},(_,i)=>i+1).map(n=><button type="button" className={'number '+(games[active].includes(n)?'selected':'')} key={n} aria-label={'Dezena '+String(n).padStart(2,'0')} aria-pressed={games[active].includes(n)} disabled={!games[active].includes(n)&&games[active].length>=rule.count} onClick={()=>toggle(n)}>{String(n).padStart(2,'0')}</button>)}</div></fieldset>
   <div className="publication-actions"><button type="button" className="button secondary" disabled={games.length>=configuration.maxGamesPerSubmission} onClick={()=>{setActive(games.length);setGames(v=>[...v,[]]);}}>Adicionar jogo</button>{games.length>1&&<button type="button" className="button secondary" onClick={()=>{setGames(v=>v.filter((_,i)=>i!==active));setActive(0);}}>Remover jogo {active+1}</button>}</div>
   <p><strong>Total previsto: {money(total)}</strong></p><button className="button">Revisar envio</button>
  </form>}
 </section>;
}
function GameList({games}:{games:number[][]}){return <ol className="receipt-games">{games.map((g,i)=><li key={i}>Jogo {i+1}: {g.map(n=>String(n).padStart(2,'0')).join(' · ')}</li>)}</ol>;}
function ReceiptSummary({receipt:r}:{receipt:Receipt}){const p=r.poolSnapshot;return <div className="receipt-summary"><p>{r.participant.name}<br/>{r.participant.email}<br/>{r.participant.whatsApp}</p><p>{rules[p.modality].label} · Concurso {p.contestNumber}</p><GameList games={r.games.map(g=>g.numbers)}/><p><strong>Total: {money(r.totalCents)}</strong></p><p>Rateio: {p.sharingRule==='EQUAL_PER_PERSON'?'Igual por pessoa confirmada':'Proporcional aos jogos pagos'}</p><p>Pix: {p.pixKey}<br/>Favorecido: {p.pixBeneficiary}<br/>Pagar até {new Date(p.paymentDeadline).toLocaleString('pt-BR')}</p>{p.instructions&&<p className="public-prose">{p.instructions}</p>}</div>;}
