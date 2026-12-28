import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {render,screen,act,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {App} from '../src/App';
const fetchMock=vi.fn<typeof fetch>();
const id='11111111-1111-4111-8111-111111111111';
const configuration={modality:'MEGA_SENA',contestNumber:1234,nickname:'Turma de teste',description:'Descrição segura\nOutra linha',instructions:'Confira os prazos.',drawAt:'2027-12-31T22:00:00Z',submissionDeadline:'2027-12-30T12:00:00Z',paymentDeadline:'2027-12-30T13:00:00Z',pricePerGameCents:'999999999999999999',sharingRule:'EQUAL_PER_PERSON',maxGamesPerSubmission:10,pixKey:'synthetic@example.test',pixBeneficiary:'Pessoa de teste',organizerWhatsApp:'(11) 99999-0000'};
const page=(overrides:Record<string,unknown>={})=>({publicCode:id,configuration,entryStatus:'OPEN',acceptingSubmissions:true,notices:[],...overrides});
function reply(data:unknown,status=200){return {ok:status<300,status,headers:new Headers(),json:async()=>data} as Response;}
function setup(){window.history.replaceState(null,'','/bolao/'+id);return render(<App/>);}
beforeEach(()=>{fetchMock.mockReset();vi.stubGlobal('fetch',fetchMock);});afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('renders public conditions without a session request or private data, preserving exact large cents',async()=>{
 fetchMock.mockResolvedValueOnce(reply(page()));setup();await screen.findByRole('heading',{name:'Turma de teste'});expect(screen.getByText('Mega-Sena · Concurso 1234')).toBeInTheDocument();expect(screen.getByText('R$ 9.999.999.999.999.999,99')).toBeInTheDocument();expect(screen.getByText('Envios abertos')).toBeInTheDocument();expect(screen.getByText('Até 10 jogos')).toBeInTheDocument();expect(screen.getByRole('link',{name:'Conversar no WhatsApp'})).toHaveAttribute('href','https://wa.me/5511999990000');expect(fetchMock).toHaveBeenCalledTimes(1);expect(fetchMock.mock.calls[0][0]).toBe('/api/v1/public/pools/'+id);expect(screen.getByText('Pessoa de teste')).toBeInTheDocument();expect(screen.getByText('synthetic@example.test')).toBeInTheDocument();expect(screen.getByRole('heading',{name:'Instruções'})).toBeInTheDocument();
});
it('presents notices, updated international contact, proportional sharing and one game with no optional prose',async()=>{
 fetchMock.mockResolvedValueOnce(reply(page({configuration:{...configuration,modality:'QUINA',nickname:'',description:'',instructions:'',sharingRule:'PROPORTIONAL_TO_PAID_GAMES',maxGamesPerSubmission:1,organizerWhatsApp:'+55 (21) 98888-0000',pricePerGameCents:'50'},notices:[{field:'organizerWhatsApp',changedAt:'2026-12-28T12:00:00Z',message:'WhatsApp atualizado.'}]})));setup();await screen.findByRole('heading',{name:'Bolão da turma'});expect(screen.getByText('Quina · Concurso 1234')).toBeInTheDocument();expect(screen.getByText('R$ 0,50')).toBeInTheDocument();expect(screen.getByText('Até 1 jogo')).toBeInTheDocument();expect(screen.getByText('Proporcional aos jogos pagos')).toBeInTheDocument();expect(screen.getByText('WhatsApp atualizado.')).toBeInTheDocument();expect(screen.getByRole('link',{name:'Conversar no WhatsApp'})).toHaveAttribute('href','https://wa.me/5521988880000');expect(screen.queryByRole('heading',{name:'Sobre o bolão'})).not.toBeInTheDocument();
});
it('keeps closed pools visible and never offers a submission form',async()=>{
 fetchMock.mockResolvedValueOnce(reply(page({entryStatus:'CLOSED',acceptingSubmissions:false})));setup();await screen.findByText('Envios encerrados');expect(screen.getByText(/encerrado definitivamente/)).toBeInTheDocument();expect(screen.queryByRole('textbox')).not.toBeInTheDocument();expect(screen.getByRole('link',{name:'Conversar no WhatsApp'})).toBeInTheDocument();
});
it('stops presenting open submissions at the exact deadline without waiting for a refresh',async()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2027-12-30T11:59:59Z'));fetchMock.mockResolvedValueOnce(reply(page()));setup();await act(async()=>{});expect(screen.getByText('Envios abertos')).toBeInTheDocument();await act(async()=>vi.advanceTimersByTime(1000));expect(screen.getByText('Envios encerrados')).toBeInTheDocument();expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('treats an already expired OPEN representation as closed, even without a timer',async()=>{
 fetchMock.mockResolvedValueOnce(reply(page({configuration:{...configuration,submissionDeadline:'2020-01-01T00:00:00Z'}})));setup();await screen.findByText('Envios encerrados');
});
it('shows the same unavailable page for a public 404 and allows an explicit retry',async()=>{
 fetchMock.mockResolvedValueOnce(reply({message:'NOT_FOUND'},404));setup();expect(await screen.findByRole('alert')).toHaveTextContent('não está disponível');expect(screen.queryByRole('heading',{name:'Condições do bolão'})).not.toBeInTheDocument();fetchMock.mockResolvedValueOnce(reply(page()));await userEvent.click(screen.getByRole('button',{name:'Atualizar condições'}));await screen.findByRole('heading',{name:'Turma de teste'});expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
it('handles offline and temporary refresh failures without linking a stale contact',async()=>{
 fetchMock.mockRejectedValueOnce(new Error('offline'));setup();expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível conectar');fetchMock.mockResolvedValueOnce(reply(page()));await userEvent.click(screen.getByRole('button',{name:'Atualizar condições'}));await screen.findByRole('heading',{name:'Turma de teste'});fetchMock.mockResolvedValueOnce(reply({message:'Indisponível.'},503));await userEvent.click(screen.getByRole('button',{name:'Atualizar condições'}));expect(await screen.findByRole('alert')).toHaveTextContent('Indisponível.');expect(screen.queryByRole('link',{name:'Conversar no WhatsApp'})).not.toBeInTheDocument();
});
it('uses the freshly fetched conditions and current WhatsApp after explicit refresh',async()=>{
 fetchMock.mockResolvedValueOnce(reply(page()));setup();await screen.findByRole('heading',{name:'Turma de teste'});fetchMock.mockResolvedValueOnce(reply(page({configuration:{...configuration,organizerWhatsApp:'(31) 97777-0000',description:'Revisada'},entryStatus:'CLOSED',acceptingSubmissions:false})));await userEvent.click(screen.getByRole('button',{name:'Atualizar condições'}));await screen.findByText('Revisada');expect(screen.getByText('Envios encerrados')).toBeInTheDocument();expect(screen.getByRole('link',{name:'Conversar no WhatsApp'})).toHaveAttribute('href','https://wa.me/5531977770000');
});
it('does not apply a pending response after unmount',async()=>{
 let finish:(r:Response)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const r=setup();expect(screen.getByRole('button',{name:'Atualizar condições'})).toBeDisabled();r.unmount();await act(async()=>finish(reply(page())));expect(screen.queryByRole('heading',{name:'Turma de teste'})).not.toBeInTheDocument();
});
it('does not apply a pending failure after unmount',async()=>{
 let fail:(e:Error)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise((_resolve,reject)=>{fail=reject;}));const r=setup();r.unmount();await act(async()=>fail(new Error('offline')));await waitFor(()=>expect(screen.queryByRole('alert')).not.toBeInTheDocument());
});
