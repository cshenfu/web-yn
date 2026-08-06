// 你全局已经有 $config_api 了，直接用
const requestConfig = $config_api;

export function getEnvUrl() {
    // 🔥 只改这一行！Vite 必须用 import.meta.env.MODE
    const env = import.meta.env.MODE || 'production';

    console.log('config.ts:28 ==> 当前环境-->', env);
    console.log('config.ts:28 ==> 接口配置-->', requestConfig[env]);

    return requestConfig[env];
}