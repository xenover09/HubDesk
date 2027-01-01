; HubDesk Windows installer (per-user, no admin needed).
; Built with makensis directly because electron-builder's NSIS target needs
; Wine on Linux to generate its uninstaller; this script generates the
; uninstaller itself and needs no Wine. App data (accounts/sign-ins in
; %APPDATA%\HubDesk) is deliberately kept on uninstall.
Unicode True
RequestExecutionLevel user
SetCompressor lzma
Name "HubDesk"
OutFile "../dist/HubDesk-Setup-0.6.1.exe"
InstallDir "$LOCALAPPDATA\Programs\HubDesk"
InstallDirRegKey HKCU "Software\HubDesk" "InstallDir"
VIProductVersion "0.6.1.0"
VIAddVersionKey "ProductName" "HubDesk"
VIAddVersionKey "FileDescription" "HubDesk Setup"
VIAddVersionKey "FileVersion" "0.6.1"
VIAddVersionKey "CompanyName" "Xenover Labs"
VIAddVersionKey "LegalCopyright" "Xenover Labs"

!include "MUI2.nsh"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\HubDesk.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open HubDesk"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Function .onInit
  FindWindow $0 "" "HubDesk"
  IntCmp $0 0 done
  MessageBox MB_OK|MB_ICONEXCLAMATION "HubDesk is running. Close it first, then run Setup again."
  Abort
  done:
FunctionEnd

Section "HubDesk" SecMain
  SetOutPath "$INSTDIR"
  File /r "../dist/win-unpacked/*.*"
  WriteUninstaller "$INSTDIR\Uninstall HubDesk.exe"
  CreateShortcut "$DESKTOP\HubDesk.lnk" "$INSTDIR\HubDesk.exe" "" "$INSTDIR\HubDesk.exe" 0
  CreateDirectory "$SMPROGRAMS\HubDesk"
  CreateShortcut "$SMPROGRAMS\HubDesk\HubDesk.lnk" "$INSTDIR\HubDesk.exe" "" "$INSTDIR\HubDesk.exe" 0
  CreateShortcut "$SMPROGRAMS\HubDesk\Uninstall HubDesk.lnk" "$INSTDIR\Uninstall HubDesk.exe"
  WriteRegStr HKCU "Software\HubDesk" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "DisplayName" "HubDesk"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "DisplayVersion" "0.6.1"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "Publisher" "Xenover Labs"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "DisplayIcon" "$INSTDIR\HubDesk.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "UninstallString" '"$INSTDIR\Uninstall HubDesk.exe"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\HubDesk.lnk"
  RMDir /r "$SMPROGRAMS\HubDesk"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\HubDesk"
  DeleteRegKey HKCU "Software\HubDesk"
  ; %APPDATA%\HubDesk (accounts and sign-ins) is kept on purpose.
SectionEnd
