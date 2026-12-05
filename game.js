import { WxGameApp } from './src/wx/wxGameApp.js';

// WeChat Mini-Game root entry point
const app = new WxGameApp();

if (typeof GameGlobal !== 'undefined') {
  GameGlobal.__sortStreakWxApp = app;
}
