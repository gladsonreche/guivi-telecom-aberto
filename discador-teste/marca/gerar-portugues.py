# Gera o arquivo de traducao do Guivi Discador (langpack_portuguese.txt).
# Formato: [texto em ingles] na linha de cima, traducao na linha de baixo.
import sys

T = """
Phone|Teclado
Logs|Ligações
Contacts|Agenda
Call|Ligar
End|Desligar
Hold|Espera
Redial|Rediscar
Backspace|Apagar
Clear|Limpar
Message|Mensagem
Send|Enviar
DND|NP
Do Not Disturb|Não perturbe
AA|AT
Auto Answer|Atender automaticamente
AC|AC
Auto Conference|Conferência automática
FWD|DES
Call Forwarding|Desvio de chamadas
CONF|CONF
Conference|Conferência
REC|GRV
Call Recording|Gravar ligação
Voicemail Number|Caixa postal
Connecting|Conectando
Calling|Chamando
Ringing|Tocando
Incoming call from|Ligação recebida de
Incoming Call|Ligação recebida
Establishing connection...|Completando a ligação...
Connected|Conectado
unencrypted|sem criptografia
Online|Conectado
Offline|Desconectado
Idle|Disponível
Away|Ausente
Connection Failed|Falha na conexão
Incorrect Password|Senha incorreta
Network connection is not available.|Sem conexão com a rede.
Answer|Atender
Decline|Recusar
Answer with Video|Atender com vídeo
Transfer|Transferir
Call Transfer|Transferir ligação
Call transfer|Transferência
Transfer Call to|Transferir para
Blind Transfer|Transferência direta
Attended Transfer|Transferência assistida
Server error|Erro no servidor
Call failed:|A ligação falhou:
Microphone and speakers are required.|É preciso ter microfone e alto-falante.
Microphone access is blocked.|O acesso ao microfone está bloqueado.
You already have an active call with this number.|Já existe uma ligação com este número.
Name|Nome
Number|Número
Time|Horário
Duration|Duração
Information|Informação
Search|Pesquisar
Add|Adicionar
Edit|Editar
Delete|Excluir
Copy|Copiar
Save|Salvar
Cancel|Cancelar
OK|OK
Import|Importar
Export|Exportar
Add Contact|Adicionar contato
Delete Contact|Excluir contato
Delete Call Log|Limpar histórico
Are you sure you want to delete the selected items?|Deseja excluir os itens selecionados?
Are you sure you want to delete?|Deseja mesmo excluir?
Phone:|Telefone:
Mobile:|Celular:
Contact|Contato
First Name|Nome
Last Name|Sobrenome
Phone Number|Ramal / telefone
Mobile Number|Celular
E-mail Address|E-mail
Address|Endereço
City|Cidade
State|Estado
Postal Code|CEP
Comment|Observação
Starred|Favorito
Account|Conta
Accounts|Contas
Add Account...|Adicionar conta...
Make Active|Ativar
Edit Account|Editar conta
Delete Account|Excluir conta
Label|Nome da conta
SIP Server|Servidor SIP
SIP Proxy|Proxy SIP
Domain|Domínio
Login|Login
Display Name|Nome exibido
Media Encryption|Criptografia do áudio
Transport|Transporte
Public Address|Endereço público
Register Refresh|Renovar registro
Publish Presence|Publicar status
Allow IP Rewrite|Permitir reescrever IP
Disable Session Timers|Desativar Session Timers
Hide Caller ID|Ocultar identificação
display password|mostrar senha
Please fill out at least the required fields marked with *.|Preencha pelo menos os campos marcados com *.
Settings|Configurações
Shortcuts|Atalhos
Always on Top|Sempre visível
Export Configuration|Exportar configuração
Import Configuration|Importar configuração
Export Call Log|Exportar histórico
Import Call Log|Importar histórico
Export Contacts|Exportar agenda
Import Contacts|Importar agenda
Export/Import|Exportar/Importar
View Log File|Ver arquivo de log
Help|Ajuda
Exit|Sair
Options|Opções
Menu|Menu
Ring Device|Tocar em
Speaker|Alto-falante
Speaker Level|Volume do alto-falante
Microphone|Microfone
Microphone Level|Volume do microfone
Mute Speaker|Silenciar alto-falante
Mute Microphone|Silenciar microfone
Ringtone|Som de chamada
Ringtone Volume|Volume do toque
Sound Events|Sons
Available Codecs|Codecs disponíveis
Enabled Codecs|Codecs ativos
Recording|Gravação
Run at System Startup|Abrir junto com o Windows
Single Call Mode|Uma ligação por vez
Call Waiting|Chamada em espera
Deny Incoming|Recusar ligações
Bring to Front on Incoming Call|Trazer à frente ao receber ligação
Random Popup Position|Aviso em posição aleatória
Handle IP changes|Reagir a mudança de IP
Handle Media Buttons|Usar botões de mídia
Headset Support|Suporte a headset
Enable Log File|Gravar arquivo de log
Enable Local Account|Ativar conta local
Disable Messaging|Desativar mensagens
Disable name lookup in directory|Não buscar nomes na agenda
Feature Codes|Códigos de função
Dialing Prefix|Prefixo de discagem
Dial Plan|Plano de discagem
Default|Padrão
Auto|Automático
No|Não
All Calls|Todas as ligações
Control Button|Botão na tela
Close All|Fechar tudo
Last Call|Última ligação
Separate|Separar
Disconnect|Desligar
Directory of Users|Lista de usuários
"""

# textos dos botoes da Guivi e telas que faltavam
T += """Return|Retorno
Enter number|Digite o número
Active Calls|Chamadas ativas
Check for Updates|Procurar atualizações
Delay|Atraso
Default List Action|Ação padrão da lista
close window to ignore call|feche a janela para ignorar
"""

ES = """
Phone=Teclado;Logs=Llamadas;Contacts=Agenda;Call=Llamar;End=Colgar;Hold=Espera;Redial=Rellamar;Backspace=Borrar;Clear=Limpiar;Message=Mensaje;Send=Enviar;DND=NM;Do Not Disturb=No molestar;AA=AT;Auto Answer=Contestar automáticamente;AC=AC;Auto Conference=Conferencia automática;FWD=DESV;Call Forwarding=Desvío de llamadas;CONF=CONF;Conference=Conferencia;REC=GRB;Call Recording=Grabar llamada;Voicemail Number=Buzón de voz;Connecting=Conectando;Calling=Llamando;Ringing=Sonando;Incoming call from=Llamada entrante de;Incoming Call=Llamada entrante;Establishing connection...=Estableciendo la llamada...;Connected=Conectado;unencrypted=sin cifrado;Online=Conectado;Offline=Desconectado;Idle=Disponible;Away=Ausente;Connection Failed=Error de conexión;Incorrect Password=Contraseña incorrecta;Network connection is not available.=Sin conexión de red.
Answer=Contestar;Decline=Rechazar;Answer with Video=Contestar con video;Transfer=Transferir;Call Transfer=Transferir llamada;Call transfer=Transferencia;Transfer Call to=Transferir a;Blind Transfer=Transferencia directa;Attended Transfer=Transferencia atendida;Server error=Error del servidor;Call failed:=La llamada falló:;Microphone and speakers are required.=Se necesitan micrófono y altavoz.;Microphone access is blocked.=El acceso al micrófono está bloqueado.;You already have an active call with this number.=Ya hay una llamada con este número.
Name=Nombre;Number=Número;Time=Hora;Duration=Duración;Information=Información;Search=Buscar;Add=Agregar;Edit=Editar;Delete=Eliminar;Copy=Copiar;Save=Guardar;Cancel=Cancelar;OK=OK;Import=Importar;Export=Exportar;Add Contact=Agregar contacto;Delete Contact=Eliminar contacto;Delete Call Log=Borrar historial;Are you sure you want to delete the selected items?=¿Eliminar los elementos seleccionados?;Are you sure you want to delete?=¿Seguro que desea eliminar?;Phone:=Teléfono:;Mobile:=Celular:;Contact=Contacto;First Name=Nombre;Last Name=Apellido;Phone Number=Extensión / teléfono;Mobile Number=Celular;E-mail Address=Correo electrónico;Address=Dirección;City=Ciudad;State=Estado;Postal Code=Código postal;Comment=Comentario;Starred=Favorito
Account=Cuenta;Accounts=Cuentas;Add Account...=Agregar cuenta...;Make Active=Activar;Edit Account=Editar cuenta;Delete Account=Eliminar cuenta;Label=Nombre de la cuenta;SIP Server=Servidor SIP;SIP Proxy=Proxy SIP;Domain=Dominio;Login=Usuario;Display Name=Nombre visible;Media Encryption=Cifrado del audio;Transport=Transporte;Public Address=Dirección pública;Register Refresh=Renovar registro;Publish Presence=Publicar estado;Allow IP Rewrite=Permitir reescribir IP;Disable Session Timers=Desactivar Session Timers;Hide Caller ID=Ocultar identificación;display password=mostrar contraseña;Please fill out at least the required fields marked with *.=Complete al menos los campos marcados con *.
Settings=Configuración;Shortcuts=Accesos directos;Always on Top=Siempre visible;Export Configuration=Exportar configuración;Import Configuration=Importar configuración;Export Call Log=Exportar historial;Import Call Log=Importar historial;Export Contacts=Exportar agenda;Import Contacts=Importar agenda;Export/Import=Exportar/Importar;View Log File=Ver archivo de registro;Help=Ayuda;Exit=Salir;Options=Opciones;Menu=Menú;Ring Device=Timbrar en;Speaker=Altavoz;Speaker Level=Volumen del altavoz;Microphone=Micrófono;Microphone Level=Volumen del micrófono;Mute Speaker=Silenciar altavoz;Mute Microphone=Silenciar micrófono;Ringtone=Tono de llamada;Ringtone Volume=Volumen del timbre;Sound Events=Sonidos;Available Codecs=Códecs disponibles;Enabled Codecs=Códecs activos;Recording=Grabación;Run at System Startup=Abrir al iniciar Windows;Single Call Mode=Una llamada a la vez;Call Waiting=Llamada en espera;Deny Incoming=Rechazar llamadas;Bring to Front on Incoming Call=Traer al frente al recibir llamada;Random Popup Position=Aviso en posición aleatoria;Handle IP changes=Reaccionar a cambios de IP;Handle Media Buttons=Usar botones multimedia;Headset Support=Soporte para auriculares;Enable Log File=Guardar archivo de registro;Enable Local Account=Activar cuenta local;Disable Messaging=Desactivar mensajes;Disable name lookup in directory=No buscar nombres en la agenda;Feature Codes=Códigos de función;Dialing Prefix=Prefijo de marcado;Dial Plan=Plan de marcado;Default=Predeterminado;Auto=Automático;No=No;All Calls=Todas las llamadas;Control Button=Botón en pantalla;Close All=Cerrar todo;Last Call=Última llamada;Separate=Separar;Disconnect=Colgar;Directory of Users=Lista de usuarios;Return=Retorno;Enter number=Marque el número;Active Calls=Llamadas activas;Check for Updates=Buscar actualizaciones;Delay=Retardo;Default List Action=Acción predeterminada de la lista;close window to ignore call=cierre la ventana para ignorar
"""

T += """Server|Servidor
Sign in with my extension|Entrar com meu ramal
Sign in|Entrar
Extension login or e-mail|Login do ramal ou e-mail
Password|Senha
Enter the login and the password.|Informe o login e a senha.
Wrong login or password. After 5 errors, wait 15 minutes.|Login ou senha incorretos. Após 5 erros, espere 15 minutos.
Use the extension login, not the company login.|Use o login do ramal, não o da empresa.
Could not reach the portal. Try again.|Não foi possível acessar o portal. Tente de novo.
"""
ES += "\nServer=Servidor;Sign in with my extension=Entrar con mi extensión;Sign in=Entrar;Extension login or e-mail=Usuario de la extensión o correo;Password=Contraseña;Enter the login and the password.=Escriba el usuario y la contraseña.;Wrong login or password. After 5 errors, wait 15 minutes.=Usuario o contraseña incorrectos. Tras 5 errores, espere 15 minutos.;Use the extension login, not the company login.=Use el usuario de la extensión, no el de la empresa.;Could not reach the portal. Try again.=No se pudo acceder al portal. Inténtelo de nuevo."

def grava(caminho, nome, locale, pares):
    linhas = ["Language Pack", "Language: " + nome, "Locale: " + locale, ""]
    for ingles, texto in pares:
        linhas += ["[" + ingles + "]", texto]
    with open(caminho, "w", encoding="utf-8-sig", newline="\r\n") as f:
        f.write("\n".join(linhas) + "\n")
    print(nome, len(pares))

res = sys.argv[1]
pt = [l.split("|") for l in T.strip().splitlines()]
es = [i.split("=", 1) for l in ES.strip().splitlines() for i in l.split(";") if i]
falta = {a for a, _ in pt} - {a for a, _ in es}
assert not falta, falta
grava(res + "/lang_pt.txt", "Portuguese (Brazil)", "0416", pt)
grava(res + "/lang_es.txt", "Spanish", "040A", es)

