@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
:: 锁定脚本当前目录，防止手动切换路径出错
cd /d %~dp0

echo ======================================
echo 开始执行 npm run build:test 打包
echo ======================================
:: 关键：必须加 call
call npm run build:test
if !errorlevel! neq 0 (
    echo 【错误】前端打包失败，终止流程！
    pause
    exit /b 1
)

echo.
echo ======================================
echo 开始构建Docker镜像 web-yunnan:latest
echo ======================================
docker build -t web-yunnan:latest .
if !errorlevel! neq 0 (
    echo 【错误】Docker镜像构建失败！
    pause
    exit /b 1
)

echo.
echo ======================================
echo 导出镜像包 web-yunnan-front.tar
echo ======================================
if exist web-yunnan-front.tar del /f /q web-yunnan-front.tar
docker save -o web-yunnan-front.tar web-yunnan:latest
if !errorlevel! neq 0 (
    echo 【错误】导出tar镜像包失败！
    pause
    exit /b 1
)

echo.
echo ======================================
echo ✅ 全部完成！
echo 镜像包文件：%cd%\web-yunnan-front.tar
echo 手动上传到服务器 /opt/application/yn-web
echo ======================================
pause
endlocal