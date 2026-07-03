[Version]
Class=IEXPRESS
SEDVersion=3

[Options]
PackagePurpose=InstallApp
ShowInstallProgramWindow=0
HideExtractAnimation=0
UseLongFileName=1
InsideCompressed=0
CAB_FixedSize=0
CAB_ResvCodeSigning=0
RebootMode=N
InstallPrompt=%InstallPrompt%
DisplayLicense=%DisplayLicense%
FinishMessage=%FinishMessage%
TargetName=%TargetName%
FriendlyName=%FriendlyName%
AppLaunched=%AppLaunched%
PostInstallCmd=%PostInstallCmd%
AdminQuietInstCmd=%AdminQuietInstCmd%
UserQuietInstCmd=%UserQuietInstCmd%
SourceFiles=SourceFiles

[Strings]
InstallPrompt=Welcome to Omnicentric DMS Setup Wizard. Do you wish to install Omnicentric DMS to your computer?
DisplayLicense=
FinishMessage=
TargetName=C:\MYFILE~1\OMNICE~1\Omnicentric-DMS-Setup.exe
FriendlyName=Omnicentric DMS Setup Wizard v2.4.0
AppLaunched=setup-post.bat
PostInstallCmd=<None>
AdminQuietInstCmd=
UserQuietInstCmd=
FILE0="Omnicentric-DMS-Enterprise-Hub.exe"
FILE1="setup-post.bat"
FILE2="install.ps1"

[SourceFiles]
SourceFiles0=C:\MYFILE~1\OMNICE~1\

[SourceFiles0]
%FILE0%=
%FILE1%=
%FILE2%=
