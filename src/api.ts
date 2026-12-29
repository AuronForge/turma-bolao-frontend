export class ApiError extends Error {
  constructor(message:string, public fields:Record<string,string>={},public retryAfter=0,public status=0,public code=''){super(message);}
}
type Method='GET'|'POST'|'DELETE'|'PATCH';
async function transport<T>(method:Method,path:string,body?:unknown,csrf?:string,tag?:string,revision?:number):Promise<{data:T;etag?:string;revision?:number}>{
  let response:Response;
  try{response=await fetch(path,{method,headers:{...body!==undefined?{'content-type':'application/json'}:{},...csrf?{'x-csrf-token':csrf}:{},...tag?{'if-match':tag}:{},...revision!==undefined?{'x-pool-revision':String(revision)}:{}},credentials:'same-origin',...body!==undefined?{body:JSON.stringify(body)}:{}});}
  catch{throw new ApiError('Não foi possível conectar. Confira sua conexão e tente novamente.');}
  if(response.ok&&response.status===204)return {data:undefined as T};
  const parsed=await Promise.resolve().then(()=>response.json()).catch(()=>({}));
  const data=parsed&&typeof parsed==='object'?parsed:{};
  if(response.ok){const revision=Number(response.headers?.get('x-pool-revision'));return {data:data as T,etag:response.headers?.get('etag')??undefined,...Number.isSafeInteger(revision)&&revision>0?{revision}:{}};}
  const fields:Record<string,string>={};
  for(const f of Array.isArray(data.fields)?data.fields:[])if(f && typeof f.path==='string' && typeof f.message==='string')fields[f.path]=f.message;
  throw new ApiError(typeof data.message==='string'?data.message:'Não foi possível concluir. Tente novamente.',fields,Number(response.headers.get('retry-after'))||0,response.status,typeof data.code==='string'?data.code:'');
}
export async function request<T=unknown>(method:Method,path:string,body?:unknown,csrf?:string):Promise<T>{return (await transport<T>(method,'/api/v1/auth/'+path,body,csrf)).data;}
export async function domainRequest<T>(method:Method,path:string,body?:unknown,csrf?:string,etag?:string){return transport<T>(method,'/api/v1/pools'+path,body,csrf,etag);}
export async function post(path:string,body:unknown):Promise<void>{await request('POST',path,body);}

export function poolAction<T>(id:string,action:'opening'|'submission-closure',revision:number,csrf:string){return transport<T>('POST','/api/v1/pools/'+id+'/'+action,undefined,csrf,undefined,revision);}
export async function publicPoolRequest<T>(code:string):Promise<T>{return (await transport<T>('GET','/api/v1/public/pools/'+encodeURIComponent(code))).data;}

export type ParticipationBody={participant:{name:string;whatsApp:string;email:string};games:{numbers:number[]}[]};
export async function sendParticipation<T>(code:string,key:string,secret:string,body:ParticipationBody){
 let response:Response;
 try{response=await fetch('/api/v1/public/pools/'+encodeURIComponent(code)+'/participations',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json','idempotency-key':key,'x-receipt-secret':secret},body:JSON.stringify(body)});}catch{throw new ApiError('A conexão falhou. Use a recuperação nesta aba para consultar ou concluir o mesmo envio.');}
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw responseFailure(response,data);
 if(!data||typeof data!=='object'||typeof data.id!=='string'||typeof data.totalCents!=='string'||!Array.isArray(data.games)||!data.participant||!data.poolSnapshot)throw new ApiError('Não foi possível confirmar a resposta. Use a recuperação nesta aba para consultar o mesmo envio.');
 return data as T;
}
function responseFailure(response:Response,raw:unknown){
 const data=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 const fields:Record<string,string>={};
 for(const value of Array.isArray(data.fields)?data.fields:[])if(value&&typeof value.path==='string'&&typeof value.message==='string')fields[value.path]=value.message;
 return new ApiError(typeof data.message==='string'?data.message:'Não foi possível concluir. Tente novamente.',fields,Number(response.headers.get('retry-after'))||0,response.status,typeof data.code==='string'?data.code:'');
}
export async function receiptImage(code:string,id:string,secret:string):Promise<Blob>{
 let response:Response;
 try{response=await fetch('/api/v1/public/pools/'+encodeURIComponent(code)+'/receipts/'+encodeURIComponent(id)+'/image',{method:'POST',credentials:'same-origin',headers:{'x-receipt-secret':secret}});}catch{throw new ApiError('O envio está registrado. Não foi possível conectar para gerar a imagem.');}
 if(!response.ok)throw responseFailure(response,await response.json().catch(()=>({})));
 if(response.headers.get('content-type')?.split(';')[0]!=='image/png')throw new ApiError('A imagem está indisponível. Seu envio continua registrado.');
 return response.blob();
}

export function participationAction<T>(poolId:string,receiptId:string,action:'contact-review'|'payment-confirmation'|'cancellation',body:unknown,revision:number,csrf:string){return transport<T>('POST','/api/v1/pools/'+encodeURIComponent(poolId)+'/participations/'+encodeURIComponent(receiptId)+'/'+action,body,csrf,undefined,revision);}
export function conferenceAction<T>(poolId:string,action:'finalizations'|'reopening',revision:number,csrf:string){return transport<T>('POST','/api/v1/pools/'+encodeURIComponent(poolId)+'/conference/'+action,undefined,csrf,undefined,revision);}
export function createApportionment<T>(poolId:string,body:unknown,revision:number,csrf:string){return transport<T>('POST','/api/v1/pools/'+encodeURIComponent(poolId)+'/apportionments',body,csrf,undefined,revision);}
