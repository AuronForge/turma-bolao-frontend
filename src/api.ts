export class ApiError extends Error {
  constructor(message:string, public fields:Record<string,string>={},public retryAfter=0){super(message);}
}
export async function post(path:string,body:unknown):Promise<void>{
  let response:Response;
  try{response=await fetch('/api/v1/auth/'+path,{method:'POST',headers:{'content-type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)});}
  catch{throw new ApiError('Não foi possível conectar. Confira sua conexão e tente novamente.');}
  if(response.ok)return;
  const data=await response.json().catch(()=>({}));
  const fields:Record<string,string>={};
  for(const f of Array.isArray(data.fields)?data.fields:[])if(f && typeof f.path==='string' && typeof f.message==='string')fields[f.path]=f.message;
  throw new ApiError(typeof data.message==='string'?data.message:'Não foi possível concluir. Tente novamente.',fields,Number(response.headers.get('retry-after'))||0);
}
