import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,act,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {PoolsManager} from '../src/PoolsManager';
import {App} from '../src/App';
const fetchMock=vi.fn<typeof fetch>();
const id='11111111-1111-4111-8111-111111111111';
const full={modality:'MEGA_SENA',contestNumber:1234,drawAt:'2027-12-28T14:00:00.000Z',nickname:'Turma',description:'Original',instructions:'Antes',pricePerGameCents:'1250',sharingRule:'EQUAL_PER_PERSON',maxGamesPerSubmission:10,submissionDeadline:'2027-12-28T12:00:00.000Z',paymentDeadline:'2027-12-28T13:00:00.000Z',pixKey:'test@example.test',pixBeneficiary:'Pessoa de teste',organizerWhatsApp:'(11) 99999-0000'};
const pool=(configuration:Record<string,string|number>={},entryStatus='DRAFT')=>({id,publicCode:id,configuration,entryStatus,revision:1});
function reply(body:unknown,status=200,etag:string|undefined='"one"'){return {ok:status<300,status,headers:new Headers(etag?{etag}:{}),json:async()=>body} as Response;}
const summary={id,modality:'MEGA_SENA',contestNumber:1234,entryStatus:'DRAFT',createdAt:'2026-12-28T12:00:00Z'};
function setup(path='/boloes'){window.history.replaceState(null,'',path);const unauthorized=vi.fn(),usage=vi.fn();const rendered=render(<PoolsManager csrf="synthetic-csrf" onUnauthorized={unauthorized} onUsage={usage}/>);return {...rendered,unauthorized,usage};}
const change=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label),{target:{value}});
const submit=()=>fireEvent.submit(screen.getByRole('button',{name:/Criar rascunho|Salvar alterações/}).closest('form')!);
beforeEach(()=>{fetchMock.mockReset();vi.stubGlobal('fetch',fetchMock);});afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('shows an empty list and creates an incomplete draft with CSRF',async()=>{
 fetchMock.mockResolvedValueOnce(reply({items:[],nextCursor:null}));const {usage}=setup();await screen.findByRole('heading',{name:'Sua turma começa aqui'});await userEvent.click(screen.getByRole('button',{name:'Novo bolão'}));expect(screen.getByRole('heading',{name:'Novo bolão'})).toBeInTheDocument();fetchMock.mockResolvedValueOnce(reply(pool(),201));await act(async()=>submit());await screen.findByText('Configuração salva.');expect(fetchMock.mock.calls[1][1]).toMatchObject({method:'POST',headers:{'x-csrf-token':'synthetic-csrf'},body:'{}'});expect(window.location.pathname).toBe('/boloes/'+id);expect(usage).toHaveBeenCalledTimes(2);expect(screen.getByRole('button',{name:'Salvar alterações'})).toBeDisabled();
});
it('serializes the complete form using exact cents and UTC instants',async()=>{
 setup('/boloes/novo');change('Modalidade','LOTOFACIL');change('Número do concurso','123');change('Data e hora do sorteio','2027-12-28T14:00');change('Apelido (opcional)','Turma nova');change('Descrição (opcional)','Descrição');change('Instruções (opcional)','Instruções');change('Preço por jogo (R$)','00012,50');change('Regra de rateio','PROPORTIONAL_TO_PAID_GAMES');change('Limite de jogos por envio','1');change('Prazo de envio','2027-12-28T12:00');change('Prazo de pagamento','2027-12-28T13:00');change('Chave Pix','test@example.test');change('Favorecido do Pix','Teste');change('WhatsApp com DDD','(11) 99999-0000');
 fetchMock.mockResolvedValueOnce(reply(pool(full),201));await act(async()=>submit());await screen.findByText('Configuração salva.');const body=JSON.parse(String(fetchMock.mock.calls[0][1]?.body));expect(body).toMatchObject({modality:'LOTOFACIL',contestNumber:123,pricePerGameCents:'1250',maxGamesPerSubmission:1,sharingRule:'PROPORTIONAL_TO_PAID_GAMES'});expect(body.drawAt).toBe(new Date('2027-12-28T14:00').toISOString());expect(screen.getByLabelText('Preço por jogo (R$)')).toHaveValue('12,50');
});
it('validates price formatting locally and presents server field errors',async()=>{
 setup('/boloes/novo');change('Preço por jogo (R$)','12,345');await act(async()=>submit());expect(screen.getByRole('alert')).toHaveTextContent('preço em reais');expect(fetchMock).not.toHaveBeenCalled();change('Preço por jogo (R$)','12.5');fetchMock.mockResolvedValueOnce(reply({message:'Revise os campos.',fields:[{path:'organizerWhatsApp',message:'Informe DDD.'}]},422));await act(async()=>submit());expect(screen.getByRole('alert')).toHaveTextContent('Revise');expect(screen.getByText('Informe DDD.')).toBeInTheDocument();
});
it('rejects clearing a previously configured date without submitting',async()=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');change('Data e hora do sorteio','');await act(async()=>submit());expect(screen.getByRole('alert')).toHaveTextContent('Revise as datas');expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('paginates the list and opens a selected pool',async()=>{
 fetchMock.mockResolvedValueOnce(reply({items:[summary],nextCursor:'cursor'}));setup();await screen.findByRole('heading',{name:'Mega-Sena · 1234'});fetchMock.mockResolvedValueOnce(reply({items:[{...summary,id:'other',modality:null,contestNumber:null}],nextCursor:null}));await userEvent.click(screen.getByRole('button',{name:'Carregar mais bolões'}));await screen.findByRole('heading',{name:'Bolão em rascunho'});expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/pools?cursor=cursor');fetchMock.mockResolvedValueOnce(reply(pool(full)));await userEvent.click(screen.getAllByRole('button',{name:'Configurar'})[0]);await screen.findByRole('heading',{name:'Configurar bolão'});expect(screen.getByLabelText('Preço por jogo (R$)')).toHaveValue('12,50');
});
it('patches only the changed field with the received ETag',async()=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');change('Instruções (opcional)','Nova instrução');fetchMock.mockResolvedValueOnce(reply(pool({...full,instructions:'Nova instrução'}),200,'"two"'));await act(async()=>submit());await screen.findByText('Configuração salva.');expect(fetchMock.mock.calls[1][1]).toMatchObject({method:'PATCH',headers:{'if-match':'"one"'},body:JSON.stringify({instructions:'Nova instrução'})});
});
it.each([412,428])('preserves local edits on conflict %s and merges them only after explicit reload/review',async status=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');change('Instruções (opcional)','Meu texto');fetchMock.mockResolvedValueOnce(reply({message:'Bolão alterado.'},status));await act(async()=>submit());expect(screen.getByRole('alert')).toHaveTextContent('Bolão alterado');expect(screen.getByLabelText('Instruções (opcional)')).toHaveValue('Meu texto');expect(screen.getByRole('button',{name:'Salvar alterações'})).toBeDisabled();
 fetchMock.mockResolvedValueOnce(reply(pool({...full,description:'Descrição de outra aba'}),200,'"two"'));await userEvent.click(screen.getByRole('button',{name:'Recarregar versão atual'}));await screen.findByText(/Versão atual carregada/);expect(screen.getByLabelText('Descrição (opcional)')).toHaveValue('Descrição de outra aba');expect(screen.getByLabelText('Instruções (opcional)')).toHaveValue('Meu texto');expect(fetchMock).toHaveBeenCalledTimes(3);
 fetchMock.mockResolvedValueOnce(reply(pool({...full,description:'Descrição de outra aba',instructions:'Meu texto'}),200,'"three"'));await act(async()=>submit());await screen.findByText('Configuração salva.');expect(fetchMock.mock.calls[3][1]).toMatchObject({headers:{'if-match':'"two"'},body:JSON.stringify({instructions:'Meu texto'})});
});
it.each(['OPEN','CLOSED'])('disables fixed fields while keeping descriptions editable in %s',async state=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full,state)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');expect(screen.getByLabelText('Modalidade')).toBeDisabled();expect(screen.getByLabelText('Prazo de pagamento')).toBeDisabled();expect(screen.getByLabelText('Descrição (opcional)')).toBeEnabled();expect(screen.getByLabelText('Data e hora do sorteio')).toBeEnabled();if(state==='CLOSED')expect(screen.getByLabelText('Prazo de envio')).toBeDisabled();else expect(screen.getByLabelText('Prazo de envio')).toBeEnabled();
});
it('disables extension when the original open deadline has expired',async()=>{
 fetchMock.mockResolvedValueOnce(reply(pool({...full,submissionDeadline:'2020-01-01T00:00:00Z'},'OPEN')));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');expect(screen.getByLabelText('Prazo de envio')).toBeDisabled();
});
it('shows private history with amounts, dates, labels and previous values, then paginates/collapses',async()=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');const event={id:'event',occurredAt:'2026-12-28T12:00:00Z',action:'POOL_CONFIGURATION_UPDATED',details:{changes:{description:{before:null,after:'Descrição'},pricePerGameCents:{before:'1000',after:'1250'},modality:{before:'MEGA_SENA',after:'QUINA'},sharingRule:{before:'EQUAL_PER_PERSON',after:'PROPORTIONAL_TO_PAID_GAMES'},drawAt:{before:'2027-01-01T00:00:00Z',after:'2027-01-02T00:00:00Z'}}}};
 fetchMock.mockResolvedValueOnce(reply({items:[event],nextCursor:'more'}));await userEvent.click(screen.getByRole('button',{name:'Ver histórico'}));await screen.findByRole('heading',{name:'Histórico do bolão'});expect(screen.getByText(/Antes: Não informado/)).toBeInTheDocument();expect(screen.getByText(/Antes: R\$ 10,00/)).toBeInTheDocument();
 fetchMock.mockResolvedValueOnce(reply({items:[{...event,id:'created',action:'POOL_CREATED',details:{fields:[]}}],nextCursor:null}));await userEvent.click(screen.getByRole('button',{name:'Carregar mais registros'}));await screen.findByRole('heading',{name:'Bolão criado'});expect(fetchMock.mock.calls[2][0]).toContain('/history?cursor=more');await userEvent.click(screen.getByRole('button',{name:'Ocultar histórico'}));expect(screen.queryByRole('heading',{name:'Histórico do bolão'})).not.toBeInTheDocument();
});
it('handles network failure, retries the list and preserves a form on a rejected write',async()=>{
 fetchMock.mockRejectedValueOnce(new Error('offline'));setup();expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar');fetchMock.mockResolvedValueOnce(reply({items:[],nextCursor:null}));await userEvent.click(screen.getByRole('button',{name:'Recarregar lista'}));await screen.findByRole('heading',{name:'Sua turma começa aqui'});await userEvent.click(screen.getByRole('button',{name:'Novo bolão'}));change('Apelido (opcional)','Preservado');fetchMock.mockResolvedValueOnce(reply({message:'Temporariamente indisponível.'},503));await act(async()=>submit());expect(screen.getByRole('alert')).toHaveTextContent('Temporariamente');expect(screen.getByLabelText('Apelido (opcional)')).toHaveValue('Preservado');
});
it('signals session expiry to the authenticated shell',async()=>{
 fetchMock.mockResolvedValueOnce(reply({message:'Entre novamente.'},401));const {unauthorized}=setup();await waitFor(()=>expect(unauthorized).toHaveBeenCalledOnce());
});
it('prevents duplicate submissions while pending and ignores results after unmount',async()=>{
 let finish:(v:Response)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const r=setup('/boloes/novo');await act(async()=>submit());expect(screen.getByRole('button',{name:'Salvando…'})).toBeDisabled();r.unmount();await act(async()=>finish(reply(pool(),201)));expect(r.usage).not.toHaveBeenCalled();
});
it('returns to the list from the editor',async()=>{
 setup('/boloes/novo');fetchMock.mockResolvedValueOnce(reply({items:[],nextCursor:null}));await userEvent.click(screen.getByRole('button',{name:'Voltar aos bolões'}));await screen.findByRole('heading',{name:'Meus bolões'});expect(window.location.pathname).toBe('/boloes');
});
const session=()=>({organizer:{id:'owner',name:'Ana',email:'ana@example.test'},csrfToken:'csrf',expiresAt:new Date(Date.now()+3600000).toISOString(),idleExpiresAt:new Date(Date.now()+1800000).toISOString()});
it('restores the management shell and refreshes session metadata after effective domain usage',async()=>{
 fetchMock.mockImplementation(async(path,options)=>String(path).endsWith('/session')?reply(options?.method==='DELETE'?{}:session(),options?.method==='DELETE'?204:200):reply({items:[],nextCursor:null}));window.history.replaceState(null,'','/boloes');render(<App/>);await screen.findByRole('heading',{name:'Meus bolões'});await waitFor(()=>expect(fetchMock.mock.calls.filter(([path])=>String(path).endsWith('/session'))).toHaveLength(2));expect(screen.getByRole('link',{name:'Sua conta'})).toHaveAttribute('href','/conta');await userEvent.click(screen.getByRole('button',{name:'Sair da conta'}));await screen.findByRole('heading',{name:'Entre na sua conta'});
});
it('handles expiration detected by the metadata refresh after a domain response',async()=>{
 fetchMock.mockResolvedValueOnce(reply(session())).mockResolvedValueOnce(reply({items:[],nextCursor:null})).mockResolvedValueOnce(reply({message:'Expirada.'},401));window.history.replaceState(null,'','/boloes');render(<App/>);expect(await screen.findByRole('alert')).toHaveTextContent('sessão expirou');
});
it('keeps the authenticated management view if its metadata refresh temporarily fails',async()=>{
 fetchMock.mockResolvedValueOnce(reply(session())).mockResolvedValueOnce(reply({items:[],nextCursor:null})).mockResolvedValueOnce(reply({message:'Indisponível.'},503));window.history.replaceState(null,'','/boloes');render(<App/>);await screen.findByRole('heading',{name:'Meus bolões'});expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('reloads newly fixed conditions after a conflict while preserving the remaining editable changes',async()=>{
 fetchMock.mockResolvedValueOnce(reply(pool(full)));setup('/boloes/'+id);await screen.findByDisplayValue('Turma');change('Modalidade','QUINA');change('Instruções (opcional)','Minha instrução');fetchMock.mockResolvedValueOnce(reply({message:'Bolão alterado.'},412));await act(async()=>submit());fetchMock.mockResolvedValueOnce(reply(pool(full,'OPEN'),200,'"opened"'));await userEvent.click(screen.getByRole('button',{name:'Recarregar versão atual'}));await screen.findByText(/Condições que ficaram bloqueadas/);expect(screen.getByLabelText('Modalidade')).toBeDisabled();expect(screen.getByLabelText('Modalidade')).toHaveValue('MEGA_SENA');expect(screen.getByLabelText('Instruções (opcional)')).toHaveValue('Minha instrução');fetchMock.mockResolvedValueOnce(reply(pool({...full,instructions:'Minha instrução'},'OPEN')));await act(async()=>submit());await screen.findByText('Configuração salva.');expect(fetchMock.mock.calls[3][1]?.body).toBe(JSON.stringify({instructions:'Minha instrução'}));
});
