; ==============================================================================
; VERTEXIA GARAGE CRM - INNO SETUP INSTALLER SCRIPT
; ==============================================================================
; Product:   Vertexia Garage CRM (Version 2.0)
; Company:   Vertexia
; Website:   https://vertexiasystem.tech
; Email:     support@vertexiasystem.tech
; Phone:     +92 317 2981931
; ==============================================================================

#define MyAppName "Vertexia Garage CRM"
#define MyAppPublisher "Vertexia"
#define MyAppVersion "2.0.2"
#define MyAppCustomerVersion "Version 2.0.2"
#define MyAppExeName "Garage CRM Suite.exe"
#define MyAppURL "https://vertexiasystem.tech"
#define MyPackageDir "desktop-release\win-unpacked"

[Setup]
; Keep original AppId for seamless in-place upgrade
AppId={{8B6E324A-95FC-4D63-B884-2195E05CE33B}}
AppName={#MyAppName}
LicenseFile=installer\LICENSE.txt
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppCustomerVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

VersionInfoVersion=2.0.2.0
VersionInfoCompany={#MyAppPublisher}
VersionInfoDescription={#MyAppName} Installer
VersionInfoProductName={#MyAppName}
VersionInfoCopyright=Copyright (C) 2026 Vertexia

DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
DisableProgramGroupPage=yes

OutputDir=dist-installer
OutputBaseFilename=Vertexia-Garage-CRM-Desktop-2.0.2-Setup
Compression=lzma
SolidCompression=yes
WizardStyle=modern
SetupIconFile=installer\app.ico
UninstallDisplayIcon={app}\app.ico
UninstallDisplayName={#MyAppName} ({#MyAppCustomerVersion})

CloseApplications=yes
CloseApplicationsFilter=*.exe,*.dll,*.node
RestartApplications=no
SetupLogging=yes

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
Source: "{#MyPackageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "installer\app.ico"; DestDir: "{app}"; DestName: "app.ico"; Flags: ignoreversion
Source: "installer\LICENSE.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"; IconIndex: 0; AppUserModelID: "com.vertexia.garagecrm"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"; IconIndex: 0; AppUserModelID: "com.vertexia.garagecrm"; Tasks: desktopicon

[Run]
Filename: "netsh.exe"; Parameters: "advfirewall firewall add rule name=""Vertexia Garage CRM LAN Server"" dir=in action=allow protocol=TCP localport=8080,8081 profile=private"; Flags: runhidden; StatusMsg: "Configuring Windows Firewall for local LAN access..."
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "netsh.exe"; Parameters: "advfirewall firewall delete rule name=""Vertexia Garage CRM LAN Server"""; Flags: runhidden

[Code]
var
  PublisherLabel: TNewStaticText;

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
