import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { FeedbackItem } from '../types/feedback';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('your-project-id') &&
    !supabaseAnonKey.includes('your-supabase-anon-public-key')
);

/**
 * 單例 Supabase 客戶端
 * 若尚未設定環境變數，會回傳 null，讓整個播放器優雅降級為「純本機離線模式」而絕不當機。
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * 寫入單筆用戶回饋至 Supabase 雲端資料庫
 * 回傳 true 表示已成功同步雲端，false 表示離線或尚未設定 Supabase
 */
export async function saveFeedbackToCloud(
  feedback: FeedbackItem,
  userId?: string | null
): Promise<boolean> {
  if (!supabase || !navigator.onLine) return false;
  try {
    const { error } = await supabase.from('feedbacks').insert({
      id: feedback.id,
      created_at: feedback.createdAt,
      month_key: feedback.monthKey,
      type: feedback.type,
      type_name: feedback.typeName,
      rating: feedback.rating,
      user_name: feedback.userName,
      contact: feedback.contact,
      content: feedback.content,
      device_info: feedback.deviceInfo,
      user_id: userId || null,
    });
    if (error) {
      console.warn('Supabase 回饋寫入失敗 (已安全保存於本機):', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('Supabase 回饋連線異常 (已安全保存於本機):', err);
    return false;
  }
}

/**
 * 管理員從 Supabase 雲端資料庫載入所有用戶回饋
 */
export async function loadAllFeedbackFromCloud(): Promise<FeedbackItem[] | null> {
  if (!supabase || !navigator.onLine) return null;
  try {
    const { data, error } = await supabase
      .from('feedbacks')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.warn('讀取雲端回饋失敗:', error.message);
      return null;
    }

    return (data || []).map((row) => ({
      id: row.id,
      createdAt: Number(row.created_at),
      monthKey: row.month_key,
      type: row.type,
      typeName: row.type_name,
      rating: Number(row.rating),
      userName: row.user_name,
      contact: row.contact || '',
      content: row.content,
      deviceInfo: row.device_info || '',
    }));
  } catch (err) {
    console.warn('讀取雲端回饋異常:', err);
    return null;
  }
}

/**
 * 管理員從 Supabase 刪除單筆回饋
 */
export async function deleteFeedbackFromCloud(id: string): Promise<boolean> {
  if (!supabase || !navigator.onLine) return false;
  try {
    const { error } = await supabase.from('feedbacks').delete().eq('id', id);
    if (error) {
      console.warn('刪除雲端回饋失敗:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('刪除雲端回饋異常:', err);
    return false;
  }
}
