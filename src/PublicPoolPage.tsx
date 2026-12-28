import {useEffect,useRef,useState} from 'react';
import {ApiError,publicPoolRequest} from './api';
import {ParticipationForm} from './ParticipationForm';
export type Configuration={modality:'MEGA_SENA'|'LOTOFACIL'|'QUINA';contestNumber:number;nickname?:string;description?:string;instructions?:string;drawAt:string;submissionDeadline:string;paymentDeadline:string;pricePerGameCents:string;sharingRule:'EQUAL_PER_PERSON'|'PROPORTIONAL_TO_PAID_GAMES';maxGamesPerSubmission:number;pixKey:string;pixBeneficiary:string;organizerWhatsApp:string};
type PublicPool={publicCode:string;configuration:Configuration;entryStatus:'OPEN'|'CLOSED';acceptingSubmissions:boolean;notices:{field:string;changedAt:string;message:string}[]};
const modalities={MEGA_SENA:'Mega-Sena',LOTOFACIL:'Lotofácil',QUINA:'Quina'};
const localDate=(value:string)=>new Date(value).toLocaleString('pt-BR');
function price(value:string){const cents=BigInt(value);return 'R$ '+(cents/100n).toLocaleString('pt-BR')+','+(cents%100n).toString().padStart(2,'0');}
export function PublicPoolPage(){
 const [pool,setPool]=useState<PublicPool|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true),[now,setNow]=useState(Date.now);
 const serial=useRef(0),code=window.location.pathname.split('/')[2];
 async function load(){
  const operation=++serial.current;setBusy(true);setError('');
  try{const data=await publicPoolRequest<PublicPool>(code);if(operation===serial.current){setPool(data);setNow(Date.now());}}
  catch(e){if(operation===serial.current){const failure=e as ApiError;setError(failure.status===404?'Este bolão não está disponível. Confira o link com o organizador.':failure.message);}}
  finally{if(operation===serial.current)setBusy(false);}
 }
 useEffect(()=>{void load();return()=>{serial.current++;};},[code]);
 useEffect(()=>{
  if(!pool?.acceptingSubmissions)return;const remaining=Date.parse(pool.configuration.submissionDeadline)-Date.now();
  if(remaining<=0)return;const timer=window.setTimeout(()=>setNow(Date.now()),Math.min(remaining,2147483647));return()=>window.clearTimeout(timer);
 },[pool,now]);
 const c=pool?.configuration,accepting=pool?.acceptingSubmissions&&pool.entryStatus==='OPEN'&&now<Date.parse(pool.configuration.submissionDeadline);
 const digits=c?.organizerWhatsApp.replace(/\D/g,'')??'',contact=digits.length<=11?'55'+digits:digits;
 return <main className="public-page"><header className="management-header"><a className="brand" href="/">Turma<span>Bolão</span></a><a href="/entrar">Área do organizador</a></header><section className="public-content">
  {busy&&<p role="status">Carregando condições…</p>}{error&&<div role="alert" className="alert">{error}</div>}<button className="button secondary" disabled={busy} onClick={()=>void load()}>Atualizar condições</button>
  {c&&<><div className="public-heading"><p className="eyebrow">Toda a turma, nas mesmas condições</p><h1>{c.nickname||'Bolão da turma'}</h1><p className="public-contest">{modalities[c.modality]} · Concurso {c.contestNumber}</p><span className="status-pill">{accepting?'Envios abertos':'Envios encerrados'}</span>{!accepting&&<p>O recebimento de novos jogos foi encerrado definitivamente.</p>}</div>
   {pool.notices.length>0&&<section className="public-notices" aria-labelledby="public-notices-title"><h2 id="public-notices-title">Avisos do organizador</h2><ul>{pool.notices.map((n,index)=><li key={n.field+n.changedAt+index}><p>{n.message}</p><time dateTime={n.changedAt}>{localDate(n.changedAt)}</time></li>)}</ul></section>}
   <div className="public-grid"><section className="public-card"><h2>Condições do bolão</h2><dl><div><dt>Preço por jogo</dt><dd>{price(c.pricePerGameCents)}</dd></div><div><dt>Rateio do prêmio</dt><dd>{c.sharingRule==='EQUAL_PER_PERSON'?'Igual por pessoa confirmada':'Proporcional aos jogos pagos'}</dd></div><div><dt>Limite por envio</dt><dd>Até {c.maxGamesPerSubmission} {c.maxGamesPerSubmission===1?'jogo':'jogos'}</dd></div></dl></section>
   <section className="public-card"><h2>Prazos e sorteio</h2><p>Horários em {Intl.DateTimeFormat().resolvedOptions().timeZone}.</p><dl>{([['Prazo de envio',c.submissionDeadline],['Prazo de pagamento',c.paymentDeadline],['Sorteio',c.drawAt]] as const).map(([label,value])=><div key={label}><dt>{label}</dt><dd><time dateTime={value}>{localDate(value)}</time></dd></div>)}</dl></section>
   <section className="public-card"><h2>Dados para pagamento</h2><dl><div><dt>Chave Pix</dt><dd>{c.pixKey}</dd></div><div><dt>Favorecido</dt><dd>{c.pixBeneficiary}</dd></div></dl><p>O pagamento é conferido pelo organizador.</p></section>
   <section className="public-card"><h2>Fale com o organizador</h2><p>{c.organizerWhatsApp}</p>{!busy&&!error&&<a className="button secondary" href={'https://wa.me/'+contact} target="_blank" rel="noopener noreferrer">Conversar no WhatsApp</a>}<p>Confira os avisos e use o contato atualizado desta página.</p></section></div>
   {c.description&&<section className="public-card public-prose"><h2>Sobre o bolão</h2><p>{c.description}</p></section>}{c.instructions&&<section className="public-card public-prose"><h2>Instruções</h2><p>{c.instructions}</p></section>}
   <ParticipationForm key={pool.publicCode} publicCode={pool.publicCode} configuration={c} accepting={!!accepting} contactAvailable={!busy&&!error} onConditionsRefresh={()=>void load()}/>
  </>}
 </section><footer>TurmaBolão · Seu bolão, sem complicação.</footer></main>;
}
