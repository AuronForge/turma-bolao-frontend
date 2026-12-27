export class ApiError extends Error {
  constructor(message:string, public fields:Record<string,string>={},public retryAfter=0,public status=0){super(message);}
}
export async function request<T=unknown>(method:'GET'|'POST'|'DELETE',path:string,body?:unknown,csrf?:string):Promise<T>{
  let response:Response;
  try{response=await fetch('/api/v1/auth/'+path,{method,headers:{...body!==undefined?{'content-type':'application/json'}:{},...csrf?{'x-csrf-token':csrf}:{}},credentials:'same-origin',...body!==undefined?{body:JSON.stringify(body)}:{}});}
  catch{throw new ApiError('Não foi possível conectar. Confira sua conexão e tente novamente.');}
  if(response.ok&&response.status===204)return undefined as T;
  const parsed=await Promise.resolve().then(()=>response.json()).catch(()=>({}));
  const data=parsed&&typeof parsed==='object'?parsed:{};
  if(response.ok)return data as T;
  const fields:Record<string,string>={};
  for(const f of Array.isArray(data.fields)?data.fields:[])if(f && typeof f.path==='string' && typeof f.message==='string')fields[f.path]=f.message;
  throw new ApiError(typeof data.message==='string'?data.message:'Não foi possível concluir. Tente novamente.',fields,Number(response.headers.get('retry-after'))||0,response.status);
}
export async function post(path:string,body:unknown):Promise<void>{await request('POST',path,body);}
