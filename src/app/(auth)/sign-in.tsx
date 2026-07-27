import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { supabase } from '@/client/supabase';

export default function SignIn() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState('');

  /** 访客一键登入（匿名账户）*/
  const handleGuestLogin = async () => {
    setGuestLoading(true);
    setError('');
    const { error: anonErr } = await supabase.auth.signInAnonymously();
    if (anonErr) {
      setError('访客登入失败，请稍后重试');
      setGuestLoading(false);
      return;
    }
    router.replace('/(app)/home');
    setGuestLoading(false);
  };

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      setError('请输入账号和密码');
      return;
    }
    setLoading(true);
    setError('');

    if (isRegister) {
      const { error: signUpError } = await supabase.auth.signUp({ email, password });
      if (signUpError) {
        setError(signUpError.message === 'User already registered' ? '该账号已注册，请直接登录' : signUpError.message);
        setLoading(false);
        return;
      }
      // 注册后直接登录
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError('注册成功，请登录');
        setIsRegister(false);
        setLoading(false);
        return;
      }
      router.replace('/(app)/home');
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setError('账号或密码错误，请重试');
        setLoading(false);
        return;
      }
      router.replace('/(app)/home');
    }
    setLoading(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F5F4F1' }}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView behavior={process.env.EXPO_OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* 顶部标识 */}
          <View className="items-center mb-12">
            {/* 印章图标 */}
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                borderWidth: 3,
                borderColor: '#C8102E',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 32 }}>{"公"}</Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '700', color: '#222222', letterSpacing: 2 }}>
              公务员晋升模拟器
            </Text>
            <Text style={{ fontSize: 12, color: '#888', marginTop: 6, letterSpacing: 1 }}>{"从科员到最高领导，你的仕途由你掌握"}</Text>
          </View>
          {/* 表单卡片 */}
          <View
            style={{
              backgroundColor: '#fff',
              borderWidth: 1,
              borderColor: '#DDD',
              padding: 24,
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#1D2D44', marginBottom: 16, letterSpacing: 1 }}>
              {isRegister ? '新建账户' : '登录系统'}
            </Text>

            <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>账号（邮箱）</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#CCC',
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                color: '#222',
                marginBottom: 12,
                backgroundColor: '#FAFAF8',
              }}
              placeholder="请输入邮箱地址"
              placeholderTextColor="#999"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <Text style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>密码</Text>
            <TextInput
              style={{
                borderWidth: 1,
                borderColor: '#CCC',
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                color: '#222',
                marginBottom: 8,
                backgroundColor: '#FAFAF8',
              }}
              placeholder="请输入密码（至少6位）"
              placeholderTextColor="#999"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleAuth}
            />

            {/* 保持节点类型不变，避免 Web 端 removeChild DOM 错误 */}
            <Text style={{ fontSize: 12, color: '#C8102E', marginBottom: 12, minHeight: 20 }}>
              {error}
            </Text>

            <Pressable
              onPress={handleAuth}
              disabled={loading}
              style={{
                backgroundColor: '#C8102E',
                paddingVertical: 13,
                alignItems: 'center',
                marginBottom: 12,
                opacity: loading ? 0.6 : 1,
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 2 }}>
                {loading ? '处理中...' : isRegister ? '立即注册' : '登录'}
              </Text>
            </Pressable>

            <Pressable onPress={() => { setIsRegister(!isRegister); setError(''); }}>
              <Text style={{ textAlign: 'center', fontSize: 13, color: '#1D2D44' }}>
                {isRegister ? '已有账户？点此登录' : '没有账户？点此注册'}
              </Text>
            </Pressable>
          </View>
          {/* 分隔线 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 20, marginBottom: 4 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: '#DDD' }} />

            <View style={{ flex: 1, height: 1, backgroundColor: '#DDD' }} />
          </View>
          {/* 访客登入 */}

          <Text style={{ textAlign: 'center', fontSize: 11, color: '#AAA', marginTop: 6 }}>{"制作By欢喜"}</Text>
          <Text style={{ textAlign: 'center', fontSize: 11, color: '#AAA', marginTop: 24, lineHeight: 18 }}>
            登录即代表同意《用户协议》及《隐私政策》
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
