; ==============================================================================
; GARAGE CRM SUITE - INNO SETUP INSTALLER SCRIPT
; ==============================================================================
; Built with the exact architecture of MedKit POS (Vertexia Desktop Suite)
; Product:   Garage CRM Suite (Auto Care & Workshop Operations System)
; Company:   Vertexia
; Website:   https://www.vertexiasystem.tech
; Email:     system@vertexiasystem.tech
; Phone:     +92 317 2981931
; ==============================================================================

#define MyAppName "Garage CRM Suite"
#define MyAppPublisher "Vertexia"
#define MyAppVersion "1.0.0"
#define MyAppExeName "Garage CRM Suite.exe"
#define MyAppURL "https://www.vertexiasystem.tech"
#define MyPackageDir "desktop-release\win-unpacked"

[Setup]
; Keep original AppId for seamless in-place upgrade
AppId={{8B6E324A-95FC-4D63-B884-2195E05CE33B}}
AppName={#MyAppName}
LicenseFile=installer\LICENSE.txt
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}

VersionInfoVersion=1.0.0.0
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
OutputBaseFilename=Garage-CRM-Setup
Compression=lzma
SolidCompression=yes
WizardStyle=modern
SetupIconFile=installer\app.ico
UninstallDisplayIcon={app}\app.ico
UninstallDisplayName={#MyAppName}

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
Filename: "netsh.exe"; Parameters: "advfirewall firewall add rule name=""Garage CRM Suite LAN Server"" dir=in action=allow protocol=TCP localport=8080,8081 profile=private"; Flags: runhidden; StatusMsg: "Configuring Windows Firewall for local LAN access..."
Filename: "{app}\{#MyAppExeName}"; Description: "Launch {#MyAppName}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent runasoriginaluser

[UninstallRun]
Filename: "netsh.exe"; Parameters: "advfirewall firewall delete rule name=""Garage CRM Suite LAN Server"""; Flags: runhidden

[Code]
var
  PublisherLabel: TNewStaticText;

procedure InitializeWizard;
begin
  PublisherLabel := TNewStaticText.Create(WizardForm);
  PublisherLabel.Parent := WizardForm;
  PublisherLabel.Caption := 'Powered by {#MyAppPublisher} - www.vertexiasystem.tech';
  PublisherLabel.Left := ScaleX(8);
  PublisherLabel.Top := WizardForm.ClientHeight - ScaleY(20);
  PublisherLabel.Font.Color := clGray;
  PublisherLabel.Font.Size := 8;
end;
