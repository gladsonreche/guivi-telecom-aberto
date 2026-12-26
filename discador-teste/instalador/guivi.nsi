; Instalador do Guivi Discador (NSIS). Instala só para o usuário atual, sem pedir administrador.
; Compilar: makensis guivi.nsi
; Os arquivos .ini, contatos e histórico da pasta "pronto" NÃO entram: têm dados de teste.
Unicode true
!include "MUI2.nsh"

!define NOME "Guivi Discador"
!define EXE "GuiviDiscador.exe"
!define ORIGEM "..\pronto"
!define DESINSTALAR "Software\Microsoft\Windows\CurrentVersion\Uninstall\GuiviDiscador"

Name "${NOME}"
OutFile "..\GuiviDiscador-Instalar.exe"
InstallDir "$LOCALAPPDATA\GuiviDiscador"
RequestExecutionLevel user
SetCompressor /SOLID lzma

!define MUI_ICON "..\marca\guivi.ico"
!define MUI_UNICON "..\marca\guivi.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"

!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"

; fecha o discador aberto antes de trocar ou apagar o programa
!macro Fechar
  IfFileExists "$INSTDIR\${EXE}" 0 +3
    ExecWait '"$INSTDIR\${EXE}" /exit'
    Sleep 1500
!macroend

Section
  !insertmacro Fechar
  SetOutPath "$INSTDIR"
  File "${ORIGEM}\${EXE}"
  File "${ORIGEM}\*.wav"
  File "LICENCA.txt"
  File "/oname=GPL-2.txt" "..\fonte\pjproject\pjproject-2.17\COPYING"
  ; este valor faz o programa guardar os dados do usuário em AppData\Roaming, fora da pasta do programa
  WriteRegStr HKCU "Software\${NOME}" "" "$INSTDIR"
  CreateShortcut "$DESKTOP\${NOME}.lnk" "$INSTDIR\${EXE}"
  CreateShortcut "$SMPROGRAMS\${NOME}.lnk" "$INSTDIR\${EXE}"
  ; botoes do painel: clicar para ligar (dial:) e transferir/retorno (guivi-transfer:)
  WriteRegStr HKCU "Software\Classes\dial" "" "URL:Ligar pelo Guivi Discador"
  WriteRegStr HKCU "Software\Classes\dial" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\dial\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteRegStr HKCU "Software\Classes\guivi-transfer" "" "URL:Transferencia Guivi Telecom"
  WriteRegStr HKCU "Software\Classes\guivi-transfer" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\guivi-transfer\shell\open\command" "" '"$INSTDIR\${EXE}" "%1"'
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "${DESINSTALAR}" "DisplayName" "${NOME}"
  WriteRegStr HKCU "${DESINSTALAR}" "Publisher" "Guivi Telecom"
  WriteRegStr HKCU "${DESINSTALAR}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${DESINSTALAR}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
SectionEnd

Section "Uninstall"
  !insertmacro Fechar
  Delete "$INSTDIR\${EXE}"
  Delete "$INSTDIR\*.wav"
  Delete "$INSTDIR\LICENCA.txt"
  Delete "$INSTDIR\GPL-2.txt"
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$DESKTOP\${NOME}.lnk"
  Delete "$SMPROGRAMS\${NOME}.lnk"
  ReadRegStr $0 HKCU "Software\Classes\dial\shell\open\command" ""
  StrCmp $0 '"$INSTDIR\${EXE}" "%1"' 0 +2
    DeleteRegKey HKCU "Software\Classes\dial"
  ReadRegStr $0 HKCU "Software\Classes\guivi-transfer\shell\open\command" ""
  StrCmp $0 '"$INSTDIR\${EXE}" "%1"' 0 +2
    DeleteRegKey HKCU "Software\Classes\guivi-transfer"
  DeleteRegKey HKCU "Software\${NOME}"
  DeleteRegKey HKCU "${DESINSTALAR}"
  ; a configuração (com a senha do ramal), os contatos e o histórico também saem
  RMDir /r "$APPDATA\${NOME}"
  RMDir /r "$LOCALAPPDATA\${NOME}"
SectionEnd
