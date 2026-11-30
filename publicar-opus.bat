@echo off
cd /d "C:\Users\DREP\Desktop\OPUS EDUCATIVO\opus-educativo-web"
echo ====== INICIO ====== > auto-push-log.txt
git config user.email "mvillaltazapata713@gmail.com" >> auto-push-log.txt 2>&1
git config user.name "Miguel Villalta" >> auto-push-log.txt 2>&1
git remote remove origin >> auto-push-log.txt 2>&1
git remote add origin https://github.com/alvill-pe/opus-educativo-web.git >> auto-push-log.txt 2>&1
git add -A >> auto-push-log.txt 2>&1
git commit -m "Rediseno premium futurista luminoso" >> auto-push-log.txt 2>&1
git branch -M main >> auto-push-log.txt 2>&1
git push -u origin main >> auto-push-log.txt 2>&1
echo ====== COMPLETADO ====== >> auto-push-log.txt
