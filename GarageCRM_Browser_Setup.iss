; ==============================================================================
; VERTEXIA GARAGE CRM (BROWSER EDITION) - INNO SETUP INSTALLER SCRIPT
; ==============================================================================
; Product:   Vertexia Garage CRM (Version 2.0.1 - Browser Edition)
; Company:   Vertexia
; Website:   https://vertexiasystem.tech
; Email:     support@vertexiasystem.tech
; Phone:     +92 317 2981931
; ==============================================================================

#define MyAppName "Vertexia Garage CRM"
#define MyAppPublisher "Vertexia"
#define MyAppVersion "2.0.1"
#define MyAppCustomerVersion "Version 2.0.1"
#define MyAppExeName "Vertexia Garage CRM.exe"
#define MyAppURL "https://vertexiasystem.tech"
#define MyPackageDir "browser-release"

[Setup]
; Separate AppId from Electron Desktop edition so both can coexist safely
AppId={{9C7F435B-86ED-4E74-A995-3206F16DF44C}}
AppName={#MyAppName} (Browser)
LicenseFile=installer\LICENSE.txt
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppCustomerVersion} (Browser)
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

VersionInfoVersion=2.0.1.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} Browser Edition Installer
VersionInfoProductName={#MyAppName}
VersionInfoCopyright=Copyright (C) 2026 Vertexia

DefaultDirName={autopf}\Vertexia Garage CRM Browser
DefaultGroupName={#MyAppName} Browser
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableProgramGroupPage=yes

OutputDir=dist-installer
OutputBaseFilename=Vertexia-Garage-CRM-Browser-2.0.1-Setup
Compression=lzma
SolidCompression=yes
WizardStyle=modern
SetupIconFile=installer\app.ico
UninstallDisplayIcon={app}\app.ico
UninstallDisplayName={#MyAppName} ({#MyAppCustomerVersion} - Browser)

CloseApplications=yes
CloseApplicationsFilter=*.exe
RestartApplications=no
SetupLogging=yes

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
Source: "{#MyPackageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "installer\app.ico"; DestDir: "{app}"; DestName: "app.ico"; Flags: ignoreversion
Source: "installer\LICENSE.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName} (Browser)"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"; IconIndex: 0; AppUserModelID: "com.vertexia.garagecrm.browser"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"; IconIndex: 0; AppUserModelID: "com.vertexia.garagecrm.browser"; Tasks: desktopicon

[Run]
Filename: "netsh.exe"; Parameters: "advfirewall firewall add rule name=""Vertexia Garage CRM Browser Server"" dir=in action=allow protocol=TCP localport=8080,8081 profile=private"; Flags: runhidden; StatusMsg: "Configuring Windows Firewall for local browser/LAN access..."
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName} in Browser"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -WindowStyle Hidden -Command ""Get-CimInstance Win32_Process -Filter \""Name='node.exe'\"" | Where-Object {{ $_.ExecutablePath -like '*Vertexia Garage CRM Browser*' }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }}"""; Flags: runhidden; RunOnceId: "StopBrowserNodeServer"
Filename: "netsh.exe"; Parameters: "advfirewall firewall delete rule name=""Vertexia Garage CRM Browser Server"""; Flags: runhidden; RunOnceId: "RemoveBrowserFirewallRule"

[Code]
var
  PublisherLabel: TNewStaticText;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Result := '';
  Exec('taskkill.exe', '/F /IM "Vertexia Garage CRM.exe" /T', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec(
    'powershell.exe',
    '-NoProfile -WindowStyle Hidden -Command "Get-CimInstance Win32_Process -Filter \"Name=''node.exe''\" | Where-Object { $_.ExecutablePath -like ''*Vertexia Garage CRM Browser*'' -or $_.CommandLine -like ''*lanServer.cjs*'' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"',
    '',
    SW_HIDE,
    ewWaitUntilTerminated,
    ResultCode
  );
end;

procedure InitializeWizard;
begin
  PublisherLabel := TNewStaticText.Create(WizardForm);
  PublisherLabel.Parent := WizardForm;
  PublisherLabel.Caption := 'Powered by {#MyAppPublisher} - vertexiasystem.tech';
  PublisherLabel.Left := ScaleX(8);
  PublisherLabel.Top := WizardForm.ClientHeight - ScaleY(20);
  PublisherLabel.Font.Color := clGray;
  PublisherLabel.Font.Size := 8;
end;
