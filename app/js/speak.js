// 기기에 들어 있는 음성으로 글을 읽어 준다.
export function speak(text, { lang = 'en-US', rate = 0.85 } = {}) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    synth.speak(u);
  } catch (e) { /* 읽어 주기가 안 되는 기기에서는 글자만 보여 준다 */ }
}
