import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import {render,screen,fireEvent,act,waitFor} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {App} from '../src/App';
import {post,ApiError} from '../src/api';
const fetchMock=vi.fn<typeof fetch>();
beforeEach(()=>{window.history.replaceState(null,'','/');vi.stubGlobal('fetch',fetchMock);fetchMock.mockReset();});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
function reply(status=202,body:unknown={},headers:Record<string,string>={}){
  fetchMock.mockResolvedValue({ok:status<300,status,headers:new Headers(headers),json:async()=>body} as Response);
}
async function fill(password='Abcdef1!',confirmation=password){
  const user=userEvent.setup();
  await user.type(screen.getByLabelText('Seu nome'),'Ana');
  await user.type(screen.getByLabelText('E-mail',{exact:true}),'ana@example.test');
  await user.type(screen.getByLabelText('Senha',{exact:true}),password);
  await user.type(screen.getByLabelText('Confirme a senha'),confirmation);
  return user;
}
describe('registration and activation screens',()=>{
  it('submits registration and explains the generic result',async()=>{
    reply();render(<App/>);const user=await fill();await user.click(screen.getByRole('button',{name:'Criar minha conta'}));
    await screen.findByRole('heading',{name:'Confira seu e-mail'});
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/registrations',expect.objectContaining({body:expect.stringContaining('passwordConfirmation')}));
    expect(screen.getByText(/Se a solicitação puder ser atendida/)).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Reenviar em 60s'})).toBeDisabled();
  });
  it('does not submit mismatching passwords',async()=>{
    render(<App/>);const user=await fill('Abcdef1!','Other1!!');await user.click(screen.getByRole('button',{name:'Criar minha conta'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('As senhas devem ser iguais.');expect(fetchMock).not.toHaveBeenCalled();
  });
  it('shows safe server field errors',async()=>{
    reply(422,{message:'Revise os campos.',fields:[{path:'name',message:'Nome inválido.'},{path:'email',message:'E-mail inválido.'},{path:'password',message:'Senha inválida.'},{path:'passwordConfirmation',message:'Confirmação inválida.'}]});
    render(<App/>);const user=await fill();await user.click(screen.getByRole('button',{name:'Criar minha conta'}));
    await screen.findByRole('alert');expect(screen.getByText('Nome inválido.')).toBeInTheDocument();expect(screen.getByText('E-mail inválido.')).toBeInTheDocument();expect(screen.getByText('Senha inválida.')).toBeInTheDocument();expect(screen.getByText('Confirmação inválida.')).toBeInTheDocument();
  });
  it('clears fields on success and allows returning to registration',async()=>{
    reply();render(<App/>);const user=await fill();await user.click(screen.getByRole('button',{name:'Criar minha conta'}));await screen.findByRole('heading',{name:'Confira seu e-mail'});
    await user.click(screen.getByRole('button',{name:'Voltar ao cadastro'}));expect(screen.getByLabelText('Senha',{exact:true})).toHaveValue('');expect(screen.getByRole('heading',{name:'Crie sua conta'})).toBeInTheDocument();
  });
  it('removes fragment before any request and only activates on explicit click',async()=>{
    const token='x'.repeat(43);window.history.replaceState(null,'','/ativar#token='+token);reply(204);render(<App/>);
    expect(window.location.hash).toBe('');expect(fetchMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button',{name:'Confirmar meu e-mail'}));await screen.findByRole('heading',{name:'E-mail confirmado!'});
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/activations',expect.objectContaining({body:JSON.stringify({token})}));
  });
  it('offers resend for a missing activation token',async()=>{
    window.history.replaceState(null,'','/ativar');reply();render(<App/>);
    expect(screen.getByRole('status')).toHaveTextContent('Não encontramos o link');
    await userEvent.type(screen.getByLabelText('E-mail para ativação'),'ana@example.test');
    await userEvent.click(screen.getByRole('button',{name:'Reenviar ativação'}));await waitFor(()=>expect(fetchMock).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/activation-requests',expect.anything());
  });
  it('keeps resend available after an expired or consumed link fails',async()=>{
    window.history.replaceState(null,'','/ativar#token='+'x'.repeat(43));reply(400,{message:'Este link é inválido ou expirou.'});render(<App/>);
    await userEvent.click(screen.getByRole('button',{name:'Confirmar meu e-mail'}));expect(await screen.findByRole('alert')).toHaveTextContent('Este link é inválido');
    expect(screen.getByRole('button',{name:'Reenviar ativação'})).toBeEnabled();
  });
  it('counts down Retry-After and permits a new request when it expires',async()=>{
    vi.useFakeTimers();window.history.replaceState(null,'','/ativar');reply(429,{message:'Aguarde.'},{'retry-after':'2'});render(<App/>);
    fireEvent.change(screen.getByLabelText('E-mail para ativação'),{target:{value:'ana@example.test'}});
    await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Reenviar ativação'})));
    expect(screen.getByRole('button',{name:'Reenviar em 2s'})).toBeDisabled();
    await act(async()=>vi.advanceTimersByTime(1000));await act(async()=>vi.advanceTimersByTime(1000));
    expect(screen.getByRole('button',{name:'Reenviar ativação'})).toBeEnabled();
  });
  it('uses pending labels while requests are in progress',async()=>{
    window.history.replaceState(null,'','/ativar#token='+'x'.repeat(43));let finish:(r:Response)=>void=()=>{};
    fetchMock.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));render(<App/>);
    fireEvent.click(screen.getByRole('button',{name:'Confirmar meu e-mail'}));expect(screen.getByRole('button',{name:'Confirmando…'})).toBeDisabled();
    await act(async()=>finish({ok:true} as Response));
  });
});
describe('API boundary',()=>{
  it('converts network failures into a user-facing message',async()=>{
    fetchMock.mockRejectedValue(new Error('private network detail'));await expect(post('registrations',{})).rejects.toThrow('Não foi possível conectar');
  });
  it('handles non-JSON and malformed fields safely',async()=>{
    fetchMock.mockResolvedValue({ok:false,headers:new Headers(),json:async()=>{throw new Error('html');}} as unknown as Response);
    await expect(post('registrations',{})).rejects.toThrow('Não foi possível concluir');
    reply(422,{message:'Revise',fields:[null,{path:5,message:4},{path:'email',message:'Inválido'}]});await expect(post('registrations',{})).rejects.toMatchObject({fields:{email:'Inválido'}});
    reply(500,{fields:{invalid:'shape'}});await expect(post('registrations',{})).rejects.toBeInstanceOf(ApiError);
  });
});
