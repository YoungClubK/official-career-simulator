// 设备唯一标识工具 — 用于无账号体系的排行榜身份
// 基于 expo-secure-store 持久化，首次生成后永久保留
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const DEVICE_ID_KEY = 'leaderboard_device_id';

function generateId(): string {
  // 生成类 UUID v4 字符串（纯前端，无需 crypto.randomUUID）
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// Web 端使用 localStorage 备用（SecureStore 不支持 Web）
function webGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function webSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
}

export async function getOrCreateDeviceId(): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      let id = webGet(DEVICE_ID_KEY);
      if (!id) { id = generateId(); webSet(DEVICE_ID_KEY, id); }
      return id;
    }
    let id = await SecureStore.getItemAsync(DEVICE_ID_KEY);
    if (!id) {
      id = generateId();
      await SecureStore.setItemAsync(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    // 降级：生成临时 ID（不持久，但不崩溃）
    return generateId();
  }
}
