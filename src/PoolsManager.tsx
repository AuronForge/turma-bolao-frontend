import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ApiError,domainRequest,poolAction} from './api';
type Configuration=Partial<Record<Field,string|number>>;
type Pool={id:string;publicCode:string;configuration:Configuration;entryStatus:'DRAFT'|'OPEN'|'CLOSED';revision:number};
type Summary={id:string;modality:string|null;contestNumber:number|null;entryStatus:Pool['entryStatus'];createdAt:string};
type Page<T>={items:T[];nextCursor:string|null};
type History={id:string;occurredAt:string;action:string;details:{apportionmentId?:string;totalPrizeCents?:string;organizerRemainderCents?:string;compositionVersion?:number;eligibleParticipants?:number;confirmedReceipts?:number;confirmedGames?:number;invalidatedApportionmentId?:string|null;receiptId?:string;observation?:string;reason?:string;paidAt?:string;totalCents?:string;latePaymentDecision?:string|null;latePaymentRejected?:boolean;effectiveAt?:string;recordedAt?:string;fields?:string[];changes?:Record<string,{before:unknown;after:unknown}>}};
const fields=[
 ['modality','Modalidade','modality'],['contestNumber','Número do concurso','number'],['drawAt','Data e hora do sorteio','datetime-local'],['nickname','Apelido (opcional)','text'],['description','Descrição (opcional)','textarea'],['instructions','Instruções (opcional)','textarea'],['pricePerGameCents','Preço por jogo (R$)','money'],['sharingRule','Regra de rateio','sharing'],['maxGamesPerSubmission','Limite de jogos por envio','number'],['submissionDeadline','Prazo de envio','datetime-local'],['paymentDeadline','Prazo de pagamento','datetime-local'],['pixKey','Chave Pix','text'],['pixBeneficiary','Favorecido do Pix','text'],['organizerWhatsApp','WhatsApp com DDD','text']
] as const;
type Field=typeof fields[number][0];
type Form=Record<Field,string>;
const labels=Object.fromEntries(fields.map(([k,v])=>[k,v]));
const fixed=['modality','contestNumber','nickname','pricePerGameCents','sharingRule','maxGamesPerSubmission','paymentDeadline','pixKey','pixBeneficiary'];
const editable=(key:Field,pool:Pool|null)=>!pool||pool.entryStatus==='DRAFT'||(!fixed.includes(key)&&(key!=='submissionDeadline'||(pool.entryStatus==='OPEN'&&Date.now()<Date.parse(String(pool.configuration.submissionDeadline)))));
const modalities:Record<string,string>={MEGA_SENA:'Mega-Sena',LOTOFACIL:'Lotofácil',QUINA:'Quina'};
const status:Record<Pool['entryStatus'],string>={DRAFT:'Rascunho',OPEN:'Aberto',CLOSED:'Envios encerrados'};
const blank=()=>Object.fromEntries(fields.map(([k])=>[k,''])) as Form;
function money(value:string){const cents=BigInt(value);return (cents/100n).toString()+','+(cents%100n).toString().padStart(2,'0');}
function formFor(c:Configuration){
 const form=blank();for(const [key,,type] of fields){const v=c[key];if(v===undefined)continue;const s=String(v);form[key]=type==='datetime-local'?new Date(Date.parse(s)-new Date(s).getTimezoneOffset()*60000).toISOString().slice(0,16):type==='money'?money(s):s;}return form;
}
function payload(form:Form,baseline:Form,creating:boolean){
 const result:Record<string,unknown>={};
 for(const [key,label,type] of fields){const value=form[key];if(creating?value==='':value===baseline[key])continue;
  if(type==='money'){
   const parts=/^([0-9]+)(?:[,.]([0-9]{1,2}))?$/.exec(value.trim());if(!parts)throw new ApiError('Informe o preço em reais, com até duas casas decimais.',{pricePerGameCents:'Exemplo: 12,50.'});
   result[key]=(BigInt(parts[1])*100n+BigInt((parts[2]??'').padEnd(2,'0'))).toString();
  }else if(type==='datetime-local'){
   if(!value||!Number.isFinite(Date.parse(value)))throw new ApiError('Revise as datas.',{[key]:'Informe '+label.toLowerCase()+'.'});result[key]=new Date(value).toISOString();
  }else result[key]=type==='number'&&value!==''?Number(value):value;
 }return result;
}
function historyValue(key:string,value:unknown){
 if(value===null)return 'Não informado';
 const text=String(value);if(key==='pricePerGameCents')return 'R$ '+money(text);
 if(['drawAt','submissionDeadline','paymentDeadline'].includes(key))return new Date(text).toLocaleString('pt-BR');
 return modalities[text]??({EQUAL_PER_PERSON:'Igual por pessoa confirmada',PROPORTIONAL_TO_PAID_GAMES:'Proporcional aos jogos pagos'} as Record<string,string>)[text]??text;
}
export function PoolsManager({csrf,onUnauthorized,onUsage}:{csrf:string;onUnauthorized:()=>void;onUsage?:()=>void}){
 const [screen,setScreen]=useState<'list'|'new'|'edit'>('list'),[items,setItems]=useState<Summary[]>([]),[next,setNext]=useState<string|null>(null),[pool,setPool]=useState<Pool|null>(null),[tag,setTag]=useState<string|undefined>(),[draft,setDraft]=useState<Form>(blank),[baseline,setBaseline]=useState<Form>(blank);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[fieldErrors,setFieldErrors]=useState<Record<string,string>>({}),[conflict,setConflict]=useState(false),[history,setHistory]=useState<History[]|null>(null),[historyCursor,setHistoryCursor]=useState<string|null>(null);
 const serial=useRef(0),linkInput=useRef<HTMLInputElement>(null);
 const [pending,setPending]=useState<'opening'|'submission-closure'|null>(null);
 async function run<T>(action:()=>Promise<T>,done:(result:T)=>void){
  const operation=++serial.current;setBusy(true);setError('');setNotice('');setFieldErrors({});
  try{const result=await action();if(operation===serial.current){done(result);onUsage?.();}}catch(e){if(operation===serial.current){const failure=e as ApiError;if(failure.status===401){onUnauthorized();return;}setError(failure.message);setFieldErrors(failure.fields??{});if(failure.status===412||failure.status===428||(failure.status===409&&failure.code==='STALE_VERSION')){setConflict(true);setPending(null);}}}finally{if(operation===serial.current)setBusy(false);}
 }
 function loadList(append=false){void run(()=>domainRequest<Page<Summary>>('GET',append&&next?'?cursor='+encodeURIComponent(next):''),r=>{setItems(append?[...items,...r.data.items]:r.data.items);setNext(r.data.nextCursor);setScreen('list');setHistory(null);window.history.replaceState(null,'','/boloes');});}
 function show(p:Pool,etag:string|undefined,keepChanges=false){
  const fresh=formFor(p.configuration),merged={...fresh};let blocked=false;if(keepChanges)for(const [k] of fields)if(draft[k]!==baseline[k]){if(editable(k,p))merged[k]=draft[k];else blocked=true;}
  setPending(null);setPool(p);setTag(etag);setBaseline(fresh);setDraft(merged);setConflict(false);setScreen('edit');setHistory(null);window.history.replaceState(null,'','/boloes/'+p.id);
  if(keepChanges)setNotice(blocked?'Versão atual carregada. Condições que ficaram bloqueadas foram recarregadas; revise suas demais alterações antes de salvar.':'Versão atual carregada. Seus campos alterados foram mantidos; revise os dados antes de salvar.');
 }
 function open(id:string,keepChanges=false){void run(()=>domainRequest<Pool>('GET','/'+id),r=>show(r.data,r.etag,keepChanges));}
 function start(){setPending(null);serial.current++;setBusy(false);setError('');setNotice('');setScreen('new');setPool(null);setTag(undefined);setDraft(blank());setBaseline(blank());setFieldErrors({});setConflict(false);setHistory(null);window.history.replaceState(null,'','/boloes/novo');}
 useEffect(()=>{
  const selected=window.location.pathname.split('/')[2];if(selected==='novo')start();else if(selected)open(selected);else loadList();
  return()=>{serial.current++;};
 // Session CSRF changes only when the authenticated context changes.
 },[csrf]);
 function save(e:FormEvent){
  e.preventDefault();if(conflict)return;
  void run(async()=>{const body=payload(draft,baseline,screen==='new');return screen==='new'?domainRequest<Pool>('POST','',body,csrf):domainRequest<Pool>('PATCH','/'+pool!.id,body,csrf,tag);},r=>{show(r.data,r.etag);setNotice('Configuração salva.');});
 }
 function loadHistory(append=false){void run(()=>domainRequest<Page<History>>('GET','/'+pool!.id+'/history'+(append&&historyCursor?'?cursor='+encodeURIComponent(historyCursor):'')),r=>{setHistory(append?[...history!,...r.data.items]:r.data.items);setHistoryCursor(r.data.nextCursor);});}
 function confirmAction(){
  if(!pending||!pool)return;const action=pending;
  void run(()=>poolAction<Pool>(pool.id,action,pool.revision,csrf),r=>{show(r.data,r.etag);setNotice(action==='opening'?(r.data.entryStatus==='CLOSED'?'Bolão publicado com envios encerrados: o prazo já foi atingido.':'Bolão aberto. Compartilhe o link com a turma.'):'Envios encerrados definitivamente.');});
 }
 async function copyLink(){
  const operation=serial.current;
  try{await navigator.clipboard.writeText(linkInput.current!.value);if(operation===serial.current)setNotice('Link copiado.');}
  catch{if(operation===serial.current){linkInput.current?.focus();linkInput.current?.select();setNotice('Selecione e copie o link no campo abaixo.');}}
 }
 const dirty=fields.some(([k])=>draft[k]!==baseline[k]);
 return <section className="pools"><div className="pools-title"><div><p className="eyebrow">Organize a turma</p><h1>{screen==='list'?'Meus bolões':screen==='new'?'Novo bolão':'Configurar bolão'}</h1></div>{screen==='list'?<button className="button" disabled={busy} onClick={start}>Novo bolão</button>:<button className="button secondary" disabled={busy} onClick={()=>loadList()}>Voltar aos bolões</button>}</div>
  {error&&<div role="alert" className="alert">{error}</div>}{notice&&<p role="status" className="notice">{notice}</p>}
  {screen==='list'?<><button className="text-button" disabled={busy} onClick={()=>loadList()}>Recarregar lista</button>{busy&&<p role="status">Carregando bolões…</p>}{!busy&&!items.length&&!error&&<div className="empty-state"><h2>Sua turma começa aqui</h2><p>Crie um rascunho e preencha as condições do seu bolão.</p></div>}<div className="pool-grid">{items.map(item=><article className="pool-summary" key={item.id}><span className="status-pill">{status[item.entryStatus]}</span><h2>{item.modality?modalities[item.modality]:'Bolão em rascunho'}{item.contestNumber?' · '+item.contestNumber:''}</h2><p>Criado em {new Date(item.createdAt).toLocaleDateString('pt-BR')}</p><button className="button secondary" disabled={busy} onClick={()=>open(item.id)}>Configurar</button><a className="text-button" href={'/boloes/'+item.id+'/participacoes'}>Conferir pagamentos</a><a className="text-button" href={'/boloes/'+item.id+'/apuracao'}>Apuração e rateio</a><a className="text-button" href={'/boloes/'+item.id+'/conferencia'}>Conferência e composição</a></article>)}</div>{next&&<button className="button secondary" disabled={busy} onClick={()=>loadList(true)}>Carregar mais bolões</button>}</>:<>
   <p className="form-intro">{screen==='new'?'Você pode salvar um rascunho e completar os campos depois.':'Revise as condições do bolão antes de salvar.'} Datas e horários seguem o fuso local do seu navegador.</p>
   {pool&&<a className="button secondary payments-link" href={'/boloes/'+pool.id+'/participacoes'}>Conferir pagamentos</a>}{pool&&<a className="text-button" href={'/boloes/'+pool.id+'/apuracao'}>Apuração e rateio</a>}{pool&&<a className="text-button" href={'/boloes/'+pool.id+'/conferencia'}>Conferência e composição</a>}{pool&&<p className="status-pill">{status[pool.entryStatus]}</p>}{pool&&pool.entryStatus!=='DRAFT'&&<p className="notice">As condições fixadas na abertura estão bloqueadas. Descrição e instruções podem ser editadas com histórico.</p>}
   {conflict&&<div className="conflict"><p>Seus dados continuam no formulário. Recarregue a versão atual e revise as diferenças antes de salvar.</p><button className="button secondary" disabled={busy} onClick={()=>open(pool!.id,true)}>Recarregar versão atual</button></div>}
   {pool&&<section className="publication" aria-label="Publicação do bolão">
    <h2>{pool.entryStatus==='DRAFT'?'Publicar bolão':'Compartilhar com a turma'}</h2>
    {pool.entryStatus==='DRAFT'?<p>A abertura publica as condições e fixa modalidade, concurso, apelido, preço, rateio, limite, Pix, favorecido e prazo de pagamento. Revise os dados abaixo. Se o prazo de envio já passou, o bolão será publicado com envios encerrados.</p>:<><label htmlFor="public-link">Link público do bolão</label><input id="public-link" ref={linkInput} readOnly value={window.location.origin+'/bolao/'+pool.publicCode}/><div className="publication-actions"><button className="button secondary" disabled={busy} onClick={()=>void copyLink()}>Copiar link</button><a className="button secondary" href={'/bolao/'+pool.publicCode} target="_blank" rel="noopener noreferrer">Ver página pública</a></div></>}
    {pool.entryStatus!=='CLOSED'&&<><button className="button secondary" disabled={busy||dirty||conflict||pending!==null} onClick={()=>setPending(pool.entryStatus==='DRAFT'?'opening':'submission-closure')}>{pool.entryStatus==='DRAFT'?'Revisar abertura':'Encerrar envios'}</button>{dirty&&<p>Salve suas alterações antes de continuar.</p>}</>}
    {pending&&<div className="action-confirmation" role="group" aria-label={pending==='opening'?'Confirmar abertura do bolão':'Confirmar encerramento dos envios'}><h3>{pending==='opening'?'Publicar estas condições?':'Encerrar os envios definitivamente?'}</h3><p>{pending==='opening'?'As condições fixadas não poderão ser alteradas após a abertura.':'Não será possível receber novos jogos nem reabrir os envios. A conferência dos pagamentos poderá continuar.'}</p><div className="publication-actions"><button className="button" disabled={busy||conflict||dirty} onClick={confirmAction}>{pending==='opening'?'Confirmar abertura':'Confirmar encerramento'}</button><button className="button secondary" disabled={busy} onClick={()=>setPending(null)}>Cancelar</button></div></div>}
   </section>}
   <form className="pool-form" onSubmit={save}>{fields.map(([key,label,type])=>{
    const locked=!editable(key,pool);
    const common={id:'pool-'+key,name:key,value:draft[key],disabled:busy||locked,'aria-invalid':!!fieldErrors[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>setDraft(v=>({...v,[key]:e.target.value}))};
    return <div className={'pool-field '+(type==='textarea'?'wide':'')} key={key}><label htmlFor={common.id}>{label}</label>{type==='modality'||type==='sharing'?<select {...common}><option value="">Selecionar</option>{Object.entries(type==='modality'?modalities:{EQUAL_PER_PERSON:'Igual por pessoa confirmada',PROPORTIONAL_TO_PAID_GAMES:'Proporcional aos jogos pagos'}).map(([value,text])=><option value={value} key={value}>{text}</option>)}</select>:type==='textarea'?<textarea {...common} rows={3} maxLength={key==='description'?2000:4000}/>:<input {...common} type={type==='money'?'text':type} inputMode={type==='money'?'decimal':undefined} min={type==='number'?1:undefined} max={key==='maxGamesPerSubmission'?10:undefined} step={type==='number'?1:undefined} maxLength={key==='nickname'?120:key==='pixKey'?254:key==='pixBeneficiary'?120:key==='organizerWhatsApp'?32:undefined}/>}<small>{locked?'Fixo após a abertura.':key==='maxGamesPerSubmission'?'De 1 a 10 jogos por envio.':key==='pricePerGameCents'?'Exemplo: 12,50.':null}</small>{fieldErrors[key]&&<small className="field-error">{fieldErrors[key]}</small>}</div>;
   })}<div className="form-actions"><button className="button" disabled={busy||conflict||(screen==='edit'&&!dirty)}>{busy?'Salvando…':screen==='new'?'Criar rascunho':'Salvar alterações'}</button></div></form>
   {pool&&<section className="pool-history"><button className="button secondary" disabled={busy} onClick={()=>history?setHistory(null):loadHistory() }>{history?'Ocultar histórico':'Ver histórico'}</button>{history&&<><h2>Histórico do bolão</h2>{history.map(event=><article key={event.id}><h3>{{APPORTIONMENT_CREATED:'Apuração registrada',CONFERENCE_FINALIZED:'Conferência finalizada',CONFERENCE_REOPENED:'Conferência reaberta',POOL_CREATED:'Bolão criado',POOL_CONFIGURATION_UPDATED:'Configuração atualizada',CONTACT_REVIEWED:'Divergência conferida',PAYMENT_CONFIRMED:'Pagamento confirmado',PARTICIPATION_CANCELLED:'Comprovante cancelado',PARTICIPATION_SUBMITTED:'Participação recebida',POOL_OPENED:'Bolão aberto',SUBMISSIONS_CLOSED:'Envios encerrados pelo organizador',SUBMISSIONS_EXPIRED:'Envios encerrados pelo prazo'}[event.action]??event.action}</h3><time>{new Date(event.occurredAt).toLocaleString('pt-BR')}</time>{event.details.apportionmentId&&<p>Apuração: {event.details.apportionmentId}</p>}{event.details.totalPrizeCents!==undefined&&<p>Total destinado ao rateio: R$ {money(event.details.totalPrizeCents)}</p>}{event.details.organizerRemainderCents!==undefined&&<p>Resíduo do organizador: R$ {money(event.details.organizerRemainderCents)}</p>}{event.details.compositionVersion!==undefined&&<p>Composição versão {event.details.compositionVersion}</p>}{event.details.confirmedGames!==undefined&&<p>{event.details.eligibleParticipants} participantes, {event.details.confirmedReceipts} comprovantes e {event.details.confirmedGames} jogos confirmados</p>}{event.details.invalidatedApportionmentId&&<p>Apuração invalidada: {event.details.invalidatedApportionmentId}</p>}{event.details.receiptId&&<p>Comprovante: {event.details.receiptId}</p>}{event.details.observation&&<p className="observation">Observação: {event.details.observation}</p>}{event.details.reason&&<p className="observation">Motivo: {event.details.reason}</p>}{event.details.paidAt&&<p>Pagamento em {new Date(event.details.paidAt).toLocaleString('pt-BR')}</p>}{event.details.totalCents&&<p>Total integral: R$ {money(event.details.totalCents)}</p>}{event.details.latePaymentDecision==='ACCEPT'&&<p>Decisão: pagamento atrasado aceito.</p>}{event.details.latePaymentRejected&&<p>Decisão: pagamento atrasado recusado.</p>}{event.details.recordedAt&&<p>Registrado em {new Date(event.details.recordedAt).toLocaleString('pt-BR')}</p>}{event.details.changes&&<dl>{Object.entries(event.details.changes).map(([key,change])=><div key={key}><dt>{labels[key]}</dt><dd>Antes: {historyValue(key,change.before)}<br/>Depois: {historyValue(key,change.after)}</dd></div>)}</dl>}</article>)}{historyCursor&&<button className="button secondary" disabled={busy} onClick={()=>loadHistory(true)}>Carregar mais registros</button>}</>}</section>}
  </>}
 </section>;
}
