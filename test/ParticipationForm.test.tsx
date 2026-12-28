import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,act,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {ParticipationForm} from '../src/ParticipationForm';
import {App} from '../src/App';
import type {Configuration} from '../src/PublicPoolPage';
const fetchMock=vi.fn<typeof fetch>(),code='11111111-1111-4111-8111-111111111111',key='22222222-2222-4222-8222-222222222222',token='a'.repeat(43);
const config:Configuration={modality:'MEGA_SENA',contestNumber:1234,nickname:'Turma',drawAt:'2027-12-31T22:00:00Z',submissionDeadline:'2027-12-30T12:00:00Z',paymentDeadline:'2027-12-30T13:00:00Z',pricePerGameCents:'1250',sharingRule:'EQUAL_PER_PERSON',maxGamesPerSubmission:10,pixKey:'synthetic@example.test',pixBeneficiary:'Pessoa de teste',organizerWhatsApp:'(11) 99999-0000',instructions:'Envie o comprovante.'};
const participant={name:'Pessoa da turma',email:'pessoa@example.test',whatsApp:'(11) 98888-0000'};
const body={participant,games:[{numbers:[1,2,3,4,5,6]}]};
const receipt=(p:Partial<Configuration>={})=>({id:key,issuedAt:'2026-12-28T12:00:00Z',participant,poolSnapshot:{...config,...p},games:[{id:code,numbers:[1,2,3,4,5,6]}],totalCents:'1250',issuedPaymentStatus:'PENDING'});
const pending=()=>({version:1,code,key,secret:token,body});
const storageKey='tb:participation:'+code;
function reply(data:unknown,status=200){return {ok:status<300,status,headers:new Headers(),json:async()=>data} as Response;}
function png(){return {ok:true,status:200,headers:new Headers({'content-type':'image/png'}),blob:async()=>new Blob(['synthetic'],{type:'image/png'})} as Response;}
function setup(p:Partial<Configuration>={},accepting=true,contactAvailable=true){const refresh=vi.fn();return {...render(<ParticipationForm publicCode={code} configuration={{...config,...p}} accepting={accepting} contactAvailable={contactAvailable} onConditionsRefresh={refresh}/>),refresh};}
const field=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
function details(){field('Nome completo',participant.name);field('Seu e-mail',participant.email);field('Seu WhatsApp com DDD',participant.whatsApp);}
function numbers(count=6,start=1){for(let n=start;n<start+count;n++)fireEvent.click(screen.getByRole('button',{name:'Dezena '+String(n).padStart(2,'0')}));}
function review(){fireEvent.submit(screen.getByRole('button',{name:'Revisar envio'}).closest('form')!);}
async function ready(){details();numbers();await act(async()=>review());}
async function confirm(){await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Confirmar envio'})));}
beforeEach(()=>{sessionStorage.clear();localStorage.clear();fetchMock.mockReset();vi.stubGlobal('fetch',fetchMock);vi.stubGlobal('URL',Object.assign(URL,{createObjectURL:vi.fn(()=> 'blob:synthetic'),revokeObjectURL:vi.fn()}));});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals();});
it('reviews before sending, generates credentials once, shows the immutable summary and downloads/shares after PNG',async()=>{
 const {refresh}=setup();details();numbers();expect(screen.getByRole('button',{name:'Dezena 07'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'Dezena 06'}));expect(screen.getByRole('button',{name:'Dezena 07'})).toBeEnabled();fireEvent.click(screen.getByRole('button',{name:'Dezena 06'}));await act(async()=>review());expect(fetchMock).not.toHaveBeenCalled();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockResolvedValueOnce(png());await confirm();await screen.findByRole('heading',{name:'Seu comprovante'});await screen.findByRole('link',{name:'Baixar comprovante PNG'});const [url,request]=fetchMock.mock.calls[0],headers=request!.headers as Record<string,string>;expect(url).toBe('/api/v1/public/pools/'+code+'/participations');expect(headers['idempotency-key']).toMatch(/^[0-9a-f-]{36}$/);expect(headers['x-receipt-secret']).toMatch(/^[A-Za-z0-9_-]{43}$/);expect(JSON.parse(String(request!.body))).toEqual(body);expect(fetchMock.mock.calls[1][1]).toMatchObject({headers:{'x-receipt-secret':headers['x-receipt-secret']}});expect(refresh).toHaveBeenCalledOnce();expect(screen.getByRole('link',{name:'Baixar comprovante PNG'})).toHaveAttribute('download','comprovante-'+key+'.png');expect(screen.getByRole('link',{name:'Continuar no WhatsApp'})).toHaveAttribute('href',expect.stringContaining('https://wa.me/5511999990000?text='));expect(document.body.textContent).not.toContain(headers['x-receipt-secret']);expect(localStorage.length).toBe(0);expect(JSON.parse(sessionStorage.getItem(storageKey)!)).toMatchObject({version:1,code,body});
});
it.each([{modality:'LOTOFACIL' as const,count:15,max:25},{modality:'QUINA' as const,count:5,max:80}])('selects exact quantities and range for $modality',async({modality,count,max})=>{
 setup({modality,maxGamesPerSubmission:1});details();numbers(count);expect(screen.getByRole('button',{name:'Adicionar jogo'})).toBeDisabled();expect(screen.getByRole('button',{name:'Dezena '+String(max).padStart(2,'0')})).toBeDisabled();expect(screen.queryByRole('button',{name:'Dezena '+String(max+1)})).not.toBeInTheDocument();await act(async()=>review());expect(screen.getByRole('heading',{name:'Revise seu envio'})).toBeInTheDocument();
});
it('validates contact, incomplete games and duplicate games before any request',async()=>{
 setup();await act(async()=>review());expect(screen.getByRole('alert')).toHaveTextContent('Revise nome');details();await act(async()=>review());expect(screen.getByRole('alert')).toHaveTextContent('6 dezenas');numbers();fireEvent.click(screen.getByRole('button',{name:'Adicionar jogo'}));numbers();await act(async()=>review());expect(screen.getByRole('alert')).toHaveTextContent('jogos repetidos');fireEvent.click(screen.getByRole('button',{name:'Remover jogo 2'}));expect(screen.getByText('Dezenas do jogo 1')).toBeInTheDocument();expect(fetchMock).not.toHaveBeenCalled();
});
it('switches between games, removes one and rejects total overflow with exact BigInt arithmetic',async()=>{
 setup({pricePerGameCents:'999999999999999999'});details();numbers();fireEvent.click(screen.getByRole('button',{name:'Adicionar jogo'}));numbers(6,2);fireEvent.click(screen.getByRole('button',{name:'Jogo 1 · 6/6'}));expect(screen.getByRole('button',{name:'Dezena 01'})).toHaveAttribute('aria-pressed','true');await act(async()=>review());expect(screen.getByRole('alert')).toHaveTextContent('total ultrapassa');expect(fetchMock).not.toHaveBeenCalled();
});
it('returns from review to edit without generating a key or sending',async()=>{
 setup();await ready();await userEvent.click(screen.getByRole('button',{name:'Corrigir dados'}));expect(screen.getByLabelText('Nome completo')).toHaveValue(participant.name);expect(sessionStorage.getItem(storageKey)).toBeNull();expect(fetchMock).not.toHaveBeenCalled();
});
it.each([422,409])('shows a definitive validation/duplicate rejection %s and permits correcting the retained data',async status=>{
 setup();await ready();fetchMock.mockResolvedValueOnce(reply({code:status===409?'DUPLICATE_GAME':'VALIDATION_ERROR',message:'Revise os jogos.',fields:[{path:'participant.email',message:'Revise este e-mail.'}]},status));await confirm();expect(screen.getByRole('alert')).toHaveTextContent('Revise os jogos');expect(screen.getByText('Revise este e-mail.')).toBeInTheDocument();expect(sessionStorage.getItem(storageKey)).not.toBeNull();await userEvent.click(screen.getByRole('button',{name:'Corrigir dados'}));expect(sessionStorage.getItem(storageKey)).toBeNull();expect(screen.getByLabelText('Nome completo')).toHaveValue(participant.name);
});
it('retains the same key/secret/body after a lost response and recovers without changing the prepared send',async()=>{
 setup();await ready();fetchMock.mockRejectedValueOnce(new Error('lost response'));await confirm();expect(screen.getByRole('alert')).toHaveTextContent('conexão falhou');expect(screen.queryByRole('button',{name:'Corrigir dados'})).not.toBeInTheDocument();const first=fetchMock.mock.calls[0];fetchMock.mockResolvedValueOnce(reply(receipt())).mockResolvedValueOnce(png());await userEvent.click(screen.getByRole('button',{name:'Tentar recuperar envio'}));await screen.findByRole('heading',{name:'Seu comprovante'});expect(fetchMock.mock.calls[1]).toEqual(first);
});
it('restores only this tab pending data and explicitly recovers an original receipt after closure',async()=>{
 sessionStorage.setItem(storageKey,JSON.stringify(pending()));setup({},false);expect(screen.getByRole('heading',{name:'Revise seu envio'})).toBeInTheDocument();expect(fetchMock).not.toHaveBeenCalled();fetchMock.mockResolvedValueOnce(reply(receipt({sharingRule:'PROPORTIONAL_TO_PAID_GAMES',instructions:undefined}))).mockResolvedValueOnce(png());await userEvent.click(screen.getByRole('button',{name:'Tentar recuperar envio'}));await screen.findByRole('link',{name:'Baixar comprovante PNG'});expect(screen.queryByRole('button',{name:'Fazer outro envio'})).not.toBeInTheDocument();expect(screen.getByText(/Rateio: Proporcional/)).toBeInTheDocument();expect(fetchMock.mock.calls[0][1]).toMatchObject({headers:{'idempotency-key':key,'x-receipt-secret':token}});
});
it('keeps a conflict pending and does not silently discard or change its key/body',async()=>{
 sessionStorage.setItem(storageKey,JSON.stringify(pending()));setup();fetchMock.mockResolvedValueOnce(reply({code:'IDEMPOTENCY_CONFLICT',message:'Recupere o corpo original.'},409));await userEvent.click(screen.getByRole('button',{name:'Tentar recuperar envio'}));expect(screen.getByRole('alert')).toHaveTextContent('corpo original');expect(screen.queryByRole('button',{name:'Corrigir dados'})).not.toBeInTheDocument();expect(sessionStorage.getItem(storageKey)).toBe(JSON.stringify(pending()));
});
it('keeps the receipt and ID after PNG failure and retries only the image endpoint',async()=>{
 setup();await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockResolvedValueOnce(reply({message:'Imagem temporariamente indisponível.',code:'IMAGE_GENERATION_FAILED'},503));await confirm();await screen.findByRole('button',{name:'Tentar gerar novamente'});expect(screen.getByText(key)).toBeInTheDocument();expect(screen.queryByRole('link',{name:'Continuar no WhatsApp'})).not.toBeInTheDocument();fetchMock.mockResolvedValueOnce(png());await userEvent.click(screen.getByRole('button',{name:'Tentar gerar novamente'}));await screen.findByRole('link',{name:'Baixar comprovante PNG'});expect(fetchMock.mock.calls.map(([path])=>String(path)).filter(p=>p.endsWith('/participations'))).toHaveLength(1);expect(fetchMock.mock.calls[1][0]).toBe(fetchMock.mock.calls[2][0]);
});
it.each(['network','type','invalid-json'])('handles PNG %s failures while retaining the summary',async failure=>{
 setup();await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201));if(failure==='network')fetchMock.mockRejectedValueOnce(new Error('offline'));else if(failure==='type')fetchMock.mockResolvedValueOnce({...png(),headers:new Headers({'content-type':'text/html'})});else fetchMock.mockResolvedValueOnce({...reply({},503),json:async()=>{throw Error('invalid json');}});
 await confirm();await screen.findByRole('button',{name:'Tentar gerar novamente'});expect(screen.getByText(key)).toBeInTheDocument();expect(screen.queryByRole('link',{name:'Baixar comprovante PNG'})).not.toBeInTheDocument();
});
it.each([null,{},'invalid-json'])('treats malformed successful JSON %s as uncertain, preserving recovery credentials',async data=>{
 setup();await ready();fetchMock.mockResolvedValueOnce(data==='invalid-json'?{...reply({}),json:async()=>{throw Error('invalid json');}}:reply(data));await confirm();expect(screen.getByRole('alert')).toHaveTextContent('confirmar a resposta');expect(screen.getByRole('button',{name:'Tentar recuperar envio'})).toBeInTheDocument();expect(sessionStorage.getItem(storageKey)).not.toBeNull();
});
it('does not send if the credential recovery cannot be saved in this tab',async()=>{
 setup();await ready();const write=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota');});await confirm();expect(screen.getByRole('alert')).toHaveTextContent('armazenamento do navegador');expect(fetchMock).not.toHaveBeenCalled();expect(screen.getByRole('button',{name:'Confirmar envio'})).toBeEnabled();write.mockRestore();
});
it.each(['invalid-json',JSON.stringify({version:1,code:'other'}),JSON.stringify({...pending(),body:{}})])('ignores malformed or unrelated stored data %s without a lookup',data=>{
 sessionStorage.setItem(storageKey,data);setup();expect(screen.getByRole('heading',{name:'Enviar meus jogos'})).toBeInTheDocument();expect(screen.getByLabelText('Nome completo')).toHaveValue('');expect(fetchMock).not.toHaveBeenCalled();
});
it('handles storage read/removal failures and keeps editing local to the tab',async()=>{
 vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('blocked');});vi.spyOn(Storage.prototype,'removeItem').mockImplementation(()=>{throw Error('blocked');});setup();await ready();await userEvent.click(screen.getByRole('button',{name:'Corrigir dados'}));expect(screen.getByRole('heading',{name:'Enviar meus jogos'})).toBeInTheDocument();
});
it('prevents duplicate confirmation and ignores a response after unmount, while retaining recoverable credentials',async()=>{
 let finish:(v:Response)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const r=setup();await ready();const button=screen.getByRole('button',{name:'Confirmar envio'});await act(async()=>{fireEvent.click(button);fireEvent.click(button);});expect(fetchMock).toHaveBeenCalledTimes(1);r.unmount();await act(async()=>finish(reply(receipt(),201)));expect(fetchMock).toHaveBeenCalledTimes(1);expect(r.refresh).not.toHaveBeenCalled();expect(sessionStorage.getItem(storageKey)).not.toBeNull();
});
it('ignores a late PNG response after unmount and does not allocate a blob URL',async()=>{
 let finish:(v:Response)=>void=()=>{};fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));const r=setup();await ready();await confirm();expect(screen.getByText('Gerando sua imagem…')).toBeInTheDocument();r.unmount();await act(async()=>finish(png()));expect(URL.createObjectURL).not.toHaveBeenCalled();expect(r.refresh).not.toHaveBeenCalled();
});
it('ignores late POST and image failures after unmount',async()=>{
 let reject:(e:Error)=>void=()=>{};fetchMock.mockImplementationOnce(()=>new Promise((_resolve,fail)=>{reject=fail;}));const r=setup();await ready();await confirm();r.unmount();await act(async()=>reject(new Error('offline')));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
 sessionStorage.clear();const q=setup();await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockImplementationOnce(()=>new Promise((_resolve,fail)=>{reject=fail;}));await confirm();q.unmount();await act(async()=>reject(new Error('image offline')));expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('clears the previous receipt credential and blob only on an explicit new send',async()=>{
 const r=setup();await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockResolvedValueOnce(png());await confirm();await screen.findByRole('button',{name:'Fazer outro envio'});await userEvent.click(screen.getByRole('button',{name:'Fazer outro envio'}));expect(screen.getByRole('heading',{name:'Enviar meus jogos'})).toBeInTheDocument();expect(sessionStorage.getItem(storageKey)).toBeNull();expect(screen.getByLabelText('Nome completo')).toHaveValue('');expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic');r.unmount();
});
it('suppresses stale contact links and uses the updated public number after image generation',async()=>{
 const r=setup({},true,false);await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockResolvedValueOnce(png());await confirm();await screen.findByRole('link',{name:'Baixar comprovante PNG'});expect(screen.queryByRole('link',{name:'Continuar no WhatsApp'})).not.toBeInTheDocument();r.rerender(<ParticipationForm publicCode={code} configuration={{...config,organizerWhatsApp:'+55 (21) 98888-0000'}} accepting contactAvailable onConditionsRefresh={r.refresh}/>);expect(screen.getByRole('link',{name:'Continuar no WhatsApp'})).toHaveAttribute('href',expect.stringContaining('https://wa.me/5521988880000?text='));
});
it('refreshes public conditions after a closed rejection and allows clearing a definitely refused send',async()=>{
 const r=setup();await ready();fetchMock.mockResolvedValueOnce(reply({code:'POOL_NOT_OPEN',message:'Envios encerrados.'},409));await confirm();expect(r.refresh).toHaveBeenCalledOnce();r.rerender(<ParticipationForm publicCode={code} configuration={config} accepting={false} contactAvailable onConditionsRefresh={r.refresh}/>);await userEvent.click(screen.getByRole('button',{name:'Corrigir dados'}));expect(screen.queryByRole('heading',{name:'Enviar meus jogos'})).not.toBeInTheDocument();
});
it('handles a generic/rate-limited response and keeps the original pending send',async()=>{
 setup();await ready();fetchMock.mockResolvedValueOnce({...reply(null,429),headers:new Headers({'retry-after':'30'})});await confirm();expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível concluir');expect(screen.getByRole('button',{name:'Tentar recuperar envio'})).toBeInTheDocument();
});
it('connects the public page and refreshes the current contact after receiving the persisted PNG',async()=>{
 window.history.replaceState(null,'','/bolao/'+code);fetchMock.mockResolvedValueOnce(reply({publicCode:code,configuration:config,entryStatus:'OPEN',acceptingSubmissions:true,notices:[]}));render(<App/>);await screen.findByRole('heading',{name:'Enviar meus jogos'});await ready();fetchMock.mockResolvedValueOnce(reply(receipt(),201)).mockResolvedValueOnce(png()).mockResolvedValueOnce(reply({publicCode:code,configuration:{...config,organizerWhatsApp:'(21) 98888-0000'},entryStatus:'CLOSED',acceptingSubmissions:false,notices:[]}));await confirm();await screen.findByRole('link',{name:'Continuar no WhatsApp'});await waitFor(()=>expect(screen.getByRole('link',{name:'Continuar no WhatsApp'})).toHaveAttribute('href',expect.stringContaining('https://wa.me/5521988880000')));expect(screen.getByText('Envios encerrados')).toBeInTheDocument();expect(fetchMock.mock.calls.filter(([path])=>String(path).includes('/auth/'))).toHaveLength(0);
});
