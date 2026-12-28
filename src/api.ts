export class ApiError extends Error {
  constructor(message:string, public fields:Record<string,string>={},public retryAfter=0,public status=0,public code=''){super(message);}
}
type Method='GET'|'POST'|'DELETE'|'PATCH';
async function transport<T>(method:Method,path:string,body?:unknown,csrf?:string,tag?:string,revision?:number):Promise<{data:T;etag?:string}>{
  let response:Response;
  try{response=await fetch(path,{method,headers:{...body!==undefined?{'content-type':'application/json'}:{},...csrf?{'x-csrf-token':csrf}:{},...tag?{'if-match':tag}:{},...revision!==undefined?{'x-pool-revision':String(revision)}:{}},credentials:'same-origin',...body!==undefined?{body:JSON.stringify(body)}:{}});}
  catch{throw new ApiError('Não foi possível conectar. Confira sua conexão e tente novamente.');}
  if(response.ok&&response.status===204)return {data:undefined as T};
  const parsed=await Promise.resolve().then(()=>response.json()).catch(()=>({}));
  const data=parsed&&typeof parsed==='object'?parsed:{};
  if(response.ok)return {data:data as T,etag:response.headers?.get('etag')??undefined};
  const fields:Record<string,string>={};
  for(const f of Array.isArray(data.fields)?data.fields:[])if(f && typeof f.path==='string' && typeof f.message==='string')fields[f.path]=f.message;
  throw new ApiError(typeof data.message==='string'?data.message:'Não foi possível concluir. Tente novamente.',fields,Number(response.headers.get('retry-after'))||0,response.status,typeof data.code==='string'?data.code:'');
}
export async function request<T=unknown>(method:Method,path:string,body?:unknown,csrf?:string):Promise<T>{return (await transport<T>(method,'/api/v1/auth/'+path,body,csrf)).data;}
export async function domainRequest<T>(method:Method,path:string,body?:unknown,csrf?:string,etag?:string){return transport<T>(method,'/api/v1/pools'+path,body,csrf,etag);}
export async function post(path:string,body:unknown):Promise<void>{await request('POST',path,body);}

export function poolAction<T>(id:string,action:'opening'|'submission-closure',revision:number,csrf:string){return transport<T>('POST','/api/v1/pools/'+id+'/'+action,undefined,csrf,undefined,revision);}
export async function publicPoolRequest<T>(code:string):Promise<T>{return (await transport<T>('GET','/api/v1/public/pools/'+encodeURIComponent(code))).data;}
