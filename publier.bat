@echo off
setlocal
cd /d "%~dp0"
title Agent Canvas - publier une nouvelle version
set "PATH=%PATH%;%ProgramFiles%\GitHub CLI;%LOCALAPPDATA%\Programs\GitHub CLI"
where gh >nul 2>nul || goto nogh
gh auth status >nul 2>nul || goto nogh

echo ============================================================
echo   Publication d'une nouvelle version d'Agent Canvas
echo ============================================================
echo [1/5] Recuperation des dernieres modifications de GitHub...
git pull --ff-only > publier.log 2>&1 || goto pullfail

echo [2/5] Installation propre des dependances et tests automatiques...
call npm ci --no-audit --no-fund >> publier.log 2>&1 || goto fail
call npm test >> publier.log 2>&1 || goto testfail
call npm run build >> publier.log 2>&1 || goto testfail

for /f "delims=" %%v in ('node -p "require('./package.json').version"') do set "VER=%%v"
git ls-remote --exit-code --tags origin "refs/tags/v%VER%" >nul 2>nul
if errorlevel 1 goto version_ok
echo La version %VER% est deja en ligne : passage a la version suivante...
call npm version patch --no-git-tag-version >nul
for /f "delims=" %%v in ('node -p "require('./package.json').version"') do set "VER=%%v"
:version_ok

echo [3/5] Enregistrement de la version %VER% dans git...
rem .gitignore exclut les fichiers secrets (.env, cles, certificats).
git add -A
git commit -q -m "Version %VER%" >nul 2>nul
git push -q >> publier.log 2>&1 || goto fail

echo [4/5] Envoi de l'etiquette v%VER% : GitHub fabrique et publie l'installateur...
git tag "v%VER%" >> publier.log 2>&1 || goto fail
git push -q origin "v%VER%" >> publier.log 2>&1 || goto fail

echo [5/5] C'est parti ! GitHub teste, fabrique et met en ligne la version %VER% (5 a 10 minutes).
echo       Suivi : https://github.com/Triplex78654/agent-canvas/actions
echo       Les utilisateurs la recevront ensuite via le bouton "Mises a jour".
echo OK %VER%> publier.result
endlocal
exit /b 0

:pullfail
echo Impossible de recuperer les modifications de GitHub (des fichiers modifies ici entrent en conflit ?).
echo Rien n'a ete publie. Details dans publier.log
goto fail

:testfail
echo Un test automatique ou la verification du code a echoue : rien n'a ete publie.
goto fail

:nogh
echo GitHub CLI manquant ou pas connecte : lance d'abord connexion-github.bat
goto fail

:fail
echo.
echo ECHEC de la publication - details dans publier.log
echo FAIL> publier.result
pause
endlocal
exit /b 1
