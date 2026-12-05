/**
 * WeChat Mini-Game (微信小游戏) Platform & Share Adapter
 * - All reward flows use native WeChat Friend Share (`wx.shareAppMessage`) instead of ads!
 * - Integrates `wx.setUserCloudStorage` and `wx.getOpenDataContext()` for the real WeChat Friends Leaderboard.
 */

function getWx() {
  if (typeof wx !== 'undefined' && wx) return wx;
  if (typeof window !== 'undefined' && window.wx) return window.wx;
  return null;
}

class WxPlatformAdapter {
  isWeChat() {
    return Boolean(getWx());
  }

  getStorage(key) {
    const api = getWx();
    try {
      if (api && typeof api.getStorageSync === 'function') {
        const val = api.getStorageSync(key);
        return val || null;
      }
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
    } catch {
      // ignore storage errors
    }
    return null;
  }

  setStorage(key, value) {
    const api = getWx();
    try {
      if (api && typeof api.setStorageSync === 'function') {
        api.setStorageSync(key, value);
        return;
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // ignore storage errors
    }
  }

  enableShareMenu(titleProvider) {
    const api = getWx();
    if (!api) return;
    try {
      if (typeof api.showShareMenu === 'function') {
        api.showShareMenu({
          withShareTicket: true,
          menus: ['shareAppMessage', 'shareTimeline']
        });
      }
      if (typeof api.onShareAppMessage === 'function') {
        api.onShareAppMessage(() => ({
          title:
            typeof titleProvider === 'function'
              ? titleProvider()
              : '🌸 这款花盆整理小游戏太解压了，快来挑战我的连胜记录！',
          imageUrl: 'assets/home-garden-bg.jpg'
        }));
      }
    } catch {
      // ignore
    }
  }

  vibrate(type = 'light') {
    const api = getWx();
    try {
      if (api && typeof api.vibrateShort === 'function') {
        api.vibrateShort({ type });
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        const ms = type === 'heavy' ? 28 : type === 'medium' ? 16 : 8;
        navigator.vibrate(ms);
      }
    } catch {
      // ignore
    }
  }

  /**
   * Trigger native WeChat Friend Share (`wx.shareAppMessage`) and resolve once user returns
   * (with a clean fallback timer for WeChat DevTools simulator & H5 browsers).
   */
  shareToFriend({ title, query = '' } = {}) {
    const api = getWx();
    const shareTitle = title || '🌸 这款花盆整理小游戏太解压了，快来挑战我的连胜记录！';

    if (api && typeof api.shareAppMessage === 'function') {
      return new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          if (typeof api.offShow === 'function') {
            try {
              api.offShow(onReturn);
            } catch {
              // ignore
            }
          }
          clearTimeout(fallbackTimer);
          resolve({ shared: true, completed: true, simulated: false });
        };
        const onReturn = () => finish();

        if (typeof api.onShow === 'function') {
          try {
            api.onShow(onReturn);
          } catch {
            // ignore
          }
        }
        // Fallback for WeChat DevTools simulator where share sheet does not trigger onShow
        const fallbackTimer = setTimeout(finish, 900);

        try {
          api.shareAppMessage({
            title: shareTitle,
            imageUrl: 'assets/home-garden-bg.jpg',
            query
          });
        } catch {
          finish();
        }
      });
    }

    // H5 Browser fallback: copy share text & resolve immediately
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareTitle).catch(() => {});
    }
    return Promise.resolve({ shared: true, completed: true, simulated: true, text: shareTitle });
  }

  /**
   * Alias used across all share-to-unlock / share-to-claim reward placements.
   */
  shareForReward(placement, { title = '', rewardLabel = '' } = {}) {
    if (placement && typeof placement === 'object') {
      ({ title = '', rewardLabel = '' } = placement);
    }
    const shareTitle =
      title || `🌸 我在玩《花间理绳》超解压！帮我点一下即可${rewardLabel || '领福利'}～`;
    return this.shareToFriend({ title: shareTitle });
  }

  /**
   * Sync player's real score to WeChat Open Data Context (微信好友排行榜).
   */
  syncCloudScore({ cleared, streak, pots }) {
    const api = getWx();
    if (api && typeof api.setUserCloudStorage === 'function') {
      try {
        api.setUserCloudStorage({
          KVDataList: [
            { key: 'clearedLevels', value: String(cleared) },
            { key: 'bestStreak', value: String(streak) },
            { key: 'totalPots', value: String(pots) }
          ]
        });
      } catch {
        // ignore in tourist mode
      }
    }
  }

  /**
   * Access WeChat Open Data Context safely (returns null outside real WeChat Mini-Game).
   */
  getOpenDataContext() {
    const api = getWx();
    if (api && typeof api.getOpenDataContext === 'function') {
      try {
        return api.getOpenDataContext();
      } catch {
        return null;
      }
    }
    return null;
  }
}

export const wxAdapter = new WxPlatformAdapter();
