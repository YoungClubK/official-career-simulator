// 角色创建页面

import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { completeCharacterCreation } from '@/db/gameApi';
import { FEMALE_AVATARS, MALE_AVATARS, SCHOOL_BONUS } from '@/types/game';

const SCHOOLS = ['985院校', '211院校', '普通本科', '大专院校'];
const SCHOOL_DESC: Record<string, string> = {
  '985院校': '名校出身，能力+10，仕途更顺',
  '211院校': '重点高校，能力+5，发展较快',
  '普通本科': '扎实基础，均衡发展',
  '大专院校': '基层起步，能力-5，靠实干晋升',
};
const AGES = Array.from({ length: 8 }, (_, i) => 18 + i);

export default function CharacterCreateScreen() {
  const router = useRouter();
  const { save, refreshSave } = useGame();
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [age, setAge] = useState(22);
  const [avatarIdx, setAvatarIdx] = useState(0);
  const [school, setSchool] = useState('普通本科');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const avatarPool = gender === '女' ? FEMALE_AVATARS : MALE_AVATARS;

  const handleCreate = async () => {
    if (!name.trim()) { setError('请输入您的姓名'); return; }
    if (!save) { setError('存档未就绪，请稍后重试'); return; }
    setLoading(true);
    setError('');
    try {
      const result = await completeCharacterCreation(save.id, {
        playerName: name.trim(),
        playerGender: gender,
        playerAge: age,
        avatarId: avatarIdx,
        school,
      });
      if (!result) {
        setError('创建失败，请重试');
        return;
      }
      await refreshSave();
      router.replace('/(app)/home');
    } catch {
      setError('创建失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-[#F7F7F5]">
      <StatusBar style="dark" />
      <ScrollView contentContainerClassName="flex-grow" keyboardShouldPersistTaps="handled">
        {/* 页眉 */}
        <View className="bg-[#C82829] pt-14 pb-6 px-6">
          <Text className="text-white text-xs tracking-widest mb-1">中华人民共和国 组织部</Text>
          <Text className="text-white text-2xl font-bold" style={{ fontFamily: 'serif' }}>干部履历登记表</Text>
          <Text className="text-white/70 text-xs mt-1">请如实填写个人信息，以供组织审查</Text>
        </View>

        <View className="px-6 py-6 gap-6">
          {/* 姓名 */}
          <View>
            <Text className="text-xs text-[#222] font-bold mb-2 tracking-wider">姓名 <Text className="text-[#C82829]">*</Text></Text>
            <TextInput
              className="border border-[#D1D1D1] bg-white px-4 py-3 text-[#222] text-base"
              placeholder="请输入真实姓名"
              placeholderTextColor="#aaa"
              value={name}
              onChangeText={setName}
              maxLength={6}
            />
          </View>

          {/* 性别 */}
          <View>
            <Text className="text-xs text-[#222] font-bold mb-2 tracking-wider">性别</Text>
            <View className="flex-row gap-3">
              {(['男', '女'] as const).map(g => (
                <Pressable
                  key={g}
                  onPress={() => { setGender(g); setAvatarIdx(0); }}
                  className={`flex-1 py-3 items-center border ${gender === g ? 'bg-[#C82829] border-[#C82829]' : 'bg-white border-[#D1D1D1]'}`}
                >
                  <Text className={`font-bold ${gender === g ? 'text-white' : 'text-[#222]'}`}>{g}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* 头像选择 */}
          <View>
            <Text className="text-xs text-[#222] font-bold mb-2 tracking-wider">头像</Text>
            <View className="flex-row flex-wrap gap-3">
              {avatarPool.map((emoji, idx) => (
                <Pressable
                  key={idx}
                  onPress={() => setAvatarIdx(idx)}
                  className={`w-14 h-14 items-center justify-center border-2 rounded-sm ${avatarIdx === idx ? 'border-[#C82829] bg-red-50' : 'border-[#D1D1D1] bg-white'}`}
                >
                  <Text className="text-3xl">{emoji}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* 年龄 */}
          <View>
            <Text className="text-xs text-[#222] font-bold mb-2 tracking-wider">入职年龄</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {AGES.map(a => (
                  <Pressable
                    key={a}
                    onPress={() => setAge(a)}
                    className={`px-4 py-2 border ${age === a ? 'bg-[#1D3B5E] border-[#1D3B5E]' : 'bg-white border-[#D1D1D1]'}`}
                  >
                    <Text className={`font-bold text-sm ${age === a ? 'text-white' : 'text-[#222]'}`}>{a}岁</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* 学历 */}
          <View>
            <Text className="text-xs text-[#222] font-bold mb-2 tracking-wider">毕业院校</Text>
            <View className="gap-2">
              {SCHOOLS.map(s => (
                <Pressable
                  key={s}
                  onPress={() => setSchool(s)}
                  className={`px-4 py-3 border flex-row items-center justify-between ${school === s ? 'bg-[#1D3B5E] border-[#1D3B5E]' : 'bg-white border-[#D1D1D1]'}`}
                >
                  <View>
                    <Text className={`font-bold text-sm ${school === s ? 'text-white' : 'text-[#222]'}`}>{s}</Text>
                    <Text className={`text-xs mt-0.5 ${school === s ? 'text-white/70' : 'text-[#888]'}`}>{SCHOOL_DESC[s]}</Text>
                  </View>
                  <Text className={`text-sm font-bold ${school === s ? 'text-yellow-300' : 'text-[#aaa]'}`}>
                    {(SCHOOL_BONUS[s] ?? 0) >= 0 ? `+${SCHOOL_BONUS[s]}` : SCHOOL_BONUS[s]}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* 预览 */}
          <View className="bg-white border border-[#D1D1D1] p-4">
            <Text className="text-xs text-[#888] mb-2 tracking-wider">— 档案预览 —</Text>
            <View className="flex-row items-center gap-4">
              <Text className="text-5xl">{avatarPool[avatarIdx]}</Text>
              <View>
                <Text className="text-lg font-bold text-[#222]">{name || '（未填写）'}</Text>
                <Text className="text-sm text-[#555]">{gender} · {age}岁 · {school}</Text>
                <Text className="text-xs text-[#C82829] mt-1">乡镇科员 | 清河镇</Text>
              </View>
            </View>
          </View>

          {error ? <Text className="text-[#C82829] text-sm text-center">{error}</Text> : null}

          {/* 确认按钮 */}
          <Pressable
            onPress={handleCreate}
            disabled={loading}
            className="bg-[#C82829] py-4 items-center mt-2"
            style={{ opacity: loading ? 0.6 : 1 }}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text className="text-white font-bold text-base tracking-widest">确认建档，开始仕途</Text>
            }
          </Pressable>

          <View className="h-8" />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
