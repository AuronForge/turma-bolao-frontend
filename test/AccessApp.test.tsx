import {afterEach,beforeEach,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,act} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {App} from '../src/App';
import {post} from '../src/api';
const fetchMock=vi.fn<typeof fetch>();
const view=()=>({organizer:{id:'synthetic',name:'Ana',email:'ana@example.test'},expiresAt:new Date(Date.now()+3600000).toISOString(),idleExpiresAt:new Date(Date.now()+1800000).toISOString(),csrfToken:'x'.repeat(43),requestId:'test'});
function response(status=200,body:unknown=view(),headers:Record<string,string>={}){return {ok:status<300,status,headers:new Headers(headers),json:async()=>body} as Response;}
function renderPath(path:string){window.history.replaceState(null,'',path);return render(<App/>);}
async function fill(){const u=userEvent.setup();await u.type(screen.getByLabelText('E-mail',{exact:true}),'ana@example.test');await u.type(screen.getByLabelText('Senha',{exact:true}),'Abcdef1!');return u;}
beforeEach(()=>{vi.stubGlobal('fetch',fetchMock);fetchMock.mockReset();});
afterEach(()=>{vi.useRealTimers();vi.restoreAllMocks();vi.unstubAllGlobals();});
it('logs in and logs out with CSRF and same-origin credentials',async()=>{
 fetchMock.mockResolvedValueOnce(response());renderPath('/entrar');const u=await fill();await u.click(screen.getByRole('button',{name:'Entrar'}));await screen.findByRole('heading',{name:'Sua conta'});expect(window.location.pathname).toBe('/conta');expect(fetchMock.mock.calls[0][1]).toMatchObject({credentials:'same-origin'});
 fetchMock.mockResolvedValueOnce(response(204));await u.click(screen.getByRole('button',{name:'Sair da conta'}));await screen.findByRole('heading',{name:'Entre na sua conta'});expect(fetchMock.mock.calls[1][1]).toMatchObject({method:'DELETE',headers:{'x-csrf-token':'x'.repeat(43)}});
});
it('presents generic failures and registration/recovery links',async()=>{
 fetchMock.mockResolvedValue(response(401,{message:'Dados inválidos.'}));renderPath('/entrar');const u=await fill();await u.click(screen.getByRole('button',{name:'Entrar'}));expect(await screen.findByRole('alert')).toHaveTextContent('Dados inválidos');expect(screen.getByRole('link',{name:'Esqueci minha senha'})).toHaveAttribute('href','/recuperar');expect(screen.getByRole('link',{name:'Criar uma conta'})).toHaveAttribute('href','/cadastro');
});
it('shows login field errors',async()=>{
 fetchMock.mockResolvedValue(response(422,{message:'Revise.',fields:[{path:'email',message:'E-mail inválido.'},{path:'password',message:'Senha inválida.'}]}));renderPath('/entrar');const u=await fill();await u.click(screen.getByRole('button',{name:'Entrar'}));await screen.findByRole('alert');expect(screen.getByText('E-mail inválido.')).toBeInTheDocument();expect(screen.getByText('Senha inválida.')).toBeInTheDocument();
});
it('restores without activity and expires at the idle deadline',async()=>{
 vi.useFakeTimers();fetchMock.mockResolvedValue(response());renderPath('/conta');expect(screen.getByRole('status')).toHaveTextContent('Aguarde');await act(async()=>{});expect(screen.getByRole('heading',{name:'Sua conta'})).toBeInTheDocument();await act(async()=>vi.advanceTimersByTime(1800000));expect(screen.getByRole('alert')).toHaveTextContent('sessão expirou');expect(fetchMock).toHaveBeenCalledTimes(1);
});
it('handles restoration failure and ignores a response after unmount',async()=>{
 fetchMock.mockResolvedValue(response(401,{message:'Entre novamente.'}));const r=renderPath('/conta');expect(await screen.findByRole('alert')).toHaveTextContent('Entre novamente.');r.unmount();let finish:(r:Response)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));const next=renderPath('/conta');next.unmount();await act(async()=>finish(response()));expect(screen.queryByText('Olá, Ana!')).not.toBeInTheDocument();
});
it('requests recovery generically and allows another request after cooldown',async()=>{
 vi.useFakeTimers();fetchMock.mockResolvedValue(response(202));renderPath('/recuperar');fireEvent.change(screen.getByLabelText('E-mail de recuperação'),{target:{value:'unknown@example.test'}});await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Enviar instruções'})));expect(screen.getByRole('heading',{name:'Confira seu e-mail'})).toBeInTheDocument();expect(screen.getByText(/Se a solicitação puder/)).toBeInTheDocument();expect(screen.getByRole('button',{name:'Reenviar em 60s'})).toBeDisabled();for(let i=0;i<60;i++)await act(async()=>vi.advanceTimersByTime(1000));fireEvent.click(screen.getByRole('button',{name:'Solicitar outro link'}));expect(screen.getByRole('heading',{name:'Recupere seu acesso'})).toBeInTheDocument();
});
it('honors server Retry-After on recovery',async()=>{
 vi.useFakeTimers();fetchMock.mockResolvedValue(response(429,{message:'Aguarde.'},{'retry-after':'2'}));renderPath('/recuperar');fireEvent.change(screen.getByLabelText('E-mail de recuperação'),{target:{value:'a@example.test'}});await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Enviar instruções'})));expect(screen.getByRole('button',{name:'Tente em 2s'})).toBeDisabled();for(let i=0;i<2;i++)await act(async()=>vi.advanceTimersByTime(1000));expect(screen.getByRole('button',{name:'Enviar instruções'})).toBeEnabled();
});
it('offers another link when the recovery token is missing',()=>{renderPath('/redefinir');expect(screen.getByRole('status')).toHaveTextContent('Não encontramos');expect(screen.getByRole('link',{name:'Solicitar novo link'})).toHaveAttribute('href','/recuperar');expect(fetchMock).not.toHaveBeenCalled();});
async function resetFill(confirm='Changed1!'){const u=userEvent.setup();await u.type(screen.getByLabelText('Nova senha',{exact:true}),'Changed1!');await u.type(screen.getByLabelText('Confirme a nova senha'),confirm);return u;}
it('removes the recovery fragment and requires equal passwords before submitting',async()=>{
 renderPath('/redefinir#token='+'t'.repeat(43));expect(window.location.hash).toBe('');expect(fetchMock).not.toHaveBeenCalled();const u=await resetFill('Different1!');await u.click(screen.getByRole('button',{name:'Salvar nova senha'}));expect(await screen.findByRole('alert')).toHaveTextContent('senhas devem ser iguais');expect(fetchMock).not.toHaveBeenCalled();
});
it('resets explicitly and requires a new login',async()=>{
 fetchMock.mockResolvedValue(response(204));renderPath('/redefinir#token='+'t'.repeat(43));const u=await resetFill();await u.click(screen.getByRole('button',{name:'Salvar nova senha'}));await screen.findByRole('heading',{name:'Senha atualizada!'});expect(screen.getByRole('link',{name:'Ir para o login'})).toHaveAttribute('href','/entrar');expect(fetchMock.mock.calls[0][1]?.body).toBe(JSON.stringify({token:'t'.repeat(43),password:'Changed1!',passwordConfirmation:'Changed1!'}));
});
it('shows reset fields and permits reissuing an invalid link',async()=>{
 fetchMock.mockResolvedValue(response(422,{message:'Revise.',fields:[{path:'password',message:'Senha inválida.'},{path:'passwordConfirmation',message:'Confirmação inválida.'}]}));renderPath('/redefinir#token='+'t'.repeat(43));const u=await resetFill();await u.click(screen.getByRole('button',{name:'Salvar nova senha'}));await screen.findByRole('alert');expect(screen.getByText('Senha inválida.')).toBeInTheDocument();expect(screen.getByText('Confirmação inválida.')).toBeInTheDocument();fetchMock.mockResolvedValue(response(400,{message:'Link inválido ou expirado.'}));await u.click(screen.getByRole('button',{name:'Salvar nova senha'}));expect(await screen.findByRole('alert')).toHaveTextContent('Link inválido');expect(screen.getByRole('link',{name:'Solicitar novo link'})).toHaveAttribute('href','/recuperar');
});
it('prevents duplicate requests while pending',async()=>{
 let finish:(r:Response)=>void=()=>{};fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));renderPath('/entrar');const u=await fill();await u.click(screen.getByRole('button',{name:'Entrar'}));expect(screen.getByRole('button',{name:'Aguarde…'})).toBeDisabled();await act(async()=>finish(response()));
});
it('records only visible explicit interactions at most once per minute',async()=>{
 vi.useFakeTimers();fetchMock.mockResolvedValue(response());renderPath('/conta');await act(async()=>{});await act(async()=>vi.advanceTimersByTime(59000));fireEvent.pointerDown(window);expect(fetchMock).toHaveBeenCalledTimes(1);await act(async()=>vi.advanceTimersByTime(1000));const visibility=vi.spyOn(document,'visibilityState','get').mockReturnValue('hidden');fireEvent.keyDown(window);expect(fetchMock).toHaveBeenCalledTimes(1);visibility.mockReturnValue('visible');await act(async()=>fireEvent.keyDown(window));expect(fetchMock).toHaveBeenCalledTimes(2);expect(fetchMock.mock.calls[1][0]).toBe('/api/v1/auth/session/activity');fireEvent.pointerDown(window);expect(fetchMock).toHaveBeenCalledTimes(2);
});
it.each([401,503])('handles activity error %s',async status=>{
 vi.useFakeTimers();fetchMock.mockResolvedValueOnce(response());renderPath('/conta');await act(async()=>{});fetchMock.mockResolvedValueOnce(response(status,{message:'Falha de atividade.'}));await act(async()=>vi.advanceTimersByTime(60000));await act(async()=>fireEvent.pointerDown(window));expect(screen.getByRole('alert')).toHaveTextContent(status===401?'sessão expirou':'Falha de atividade');if(status===503)expect(screen.getByRole('heading',{name:'Sua conta'})).toBeInTheDocument();
});
it('handles logout rejection and session invalidation',async()=>{
 fetchMock.mockResolvedValueOnce(response());renderPath('/conta');await screen.findByRole('heading',{name:'Sua conta'});fetchMock.mockResolvedValueOnce(response(403,{message:'Atualize a página.'}));await userEvent.click(screen.getByRole('button',{name:'Sair da conta'}));expect(await screen.findByRole('alert')).toHaveTextContent('Atualize');fetchMock.mockResolvedValueOnce(response(401,{message:'Inválida.'}));await userEvent.click(screen.getByRole('button',{name:'Sair da conta'}));await screen.findByRole('heading',{name:'Entre na sua conta'});
});
it('handles a null JSON error safely',async()=>{fetchMock.mockResolvedValue(response(500,null));await expect(post('session',{})).rejects.toThrow('Não foi possível concluir');});
