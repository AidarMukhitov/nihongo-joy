const {defineConfig}=require('@playwright/test');
module.exports=defineConfig({testDir:'tests/browser',timeout:30000,use:{baseURL:'http://127.0.0.1:8765',viewport:{width:390,height:844},screenshot:'only-on-failure'},webServer:{command:'python -m http.server 8765 --directory web --bind 127.0.0.1',url:'http://127.0.0.1:8765',reuseExistingServer:!process.env.CI},reporter:'list'});
