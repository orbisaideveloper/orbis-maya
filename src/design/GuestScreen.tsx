import { useLocale } from '../i18n'
import LanguagePicker from '../LanguagePicker'

const guestCopy = {
 bn: {title:'গেস্ট হিসেবে দেখুন', lead:'অ্যাকাউন্ট ছাড়াই Astro Kundli সম্পর্কে জানুন। এখানে শুধু নমুনা দেখানো হচ্ছে।', experiences:'আমাদের সুবিধা', chart:'জন্মছক ও রাশি', chartBody:'জন্মের তারিখ, সময় ও স্থান থেকে জন্মছকের ব্যাখ্যা দেখা যায়। ব্যক্তিগত জন্মছক তৈরি করতে অ্যাকাউন্টে সাইন ইন করুন।', dream:'স্বপ্ন বিশ্লেষণ', dreamBody:'স্বপ্নের প্রতীক ও অনুভূতি নিয়ে ভাবনার উদাহরণ: নদী পরিবর্তন বা প্রবাহের প্রতীক হতে পারে। এটি নিশ্চিত ভবিষ্যদ্বাণী নয়।', chat:'Ask Maya', chatBody:'জ্যোতিষ ও স্বপ্ন সম্পর্কে প্রশ্নের সম্ভাব্য ব্যাখ্যা পাওয়া যায়। AI কথোপকথন ব্যবহার করতে সাইন ইন করুন।', signIn:'সাইন ইন', signUp:'সাইন আপ', back:'ফিরে যান'},
 en: {title:'Explore as a guest', lead:'Get to know Astro Kundli without an account. These are examples only.', experiences:'What you can explore', chart:'Birth chart & zodiac', chartBody:'Explore a traditional interpretation based on birth date, time and place. Sign in to create a personal chart.', dream:'Dream analysis', dreamBody:'Example: a river in a dream may invite reflection on change or flow. This is not a certain prediction.', chat:'Ask Maya', chatBody:'Discover how Maya can help explore astrology and dreams. Sign in to use AI conversations.', signIn:'Sign in', signUp:'Sign up', back:'Go back'},
 hi: {title:'अतिथि के रूप में देखें', lead:'बिना खाते के Astro Kundli को जानें। यहाँ केवल उदाहरण हैं।', experiences:'आप क्या देख सकते हैं', chart:'जन्मकुंडली और राशि', chartBody:'जन्म की तारीख, समय और स्थान से पारंपरिक कुंडली की व्याख्या देखें। व्यक्तिगत कुंडली बनाने के लिए साइन इन करें।', dream:'सपना विश्लेषण', dreamBody:'उदाहरण: सपने में नदी बदलाव या प्रवाह पर विचार करने का संकेत हो सकती है। यह निश्चित भविष्यवाणी नहीं है।', chat:'Ask Maya', chatBody:'ज्योतिष और सपनों के प्रश्नों को समझने में माया की मदद देखें। AI बातचीत के लिए साइन इन करें।', signIn:'साइन इन', signUp:'साइन अप', back:'वापस जाएँ'},
}

export default function GuestScreen(){
 const copy=guestCopy[useLocale()]
 return <section className="guest-screen" aria-labelledby="guest-title">
  <header className="guest-header"><a href="#/welcome" aria-label={copy.back}>‹</a><LanguagePicker/></header>
  <h1 id="guest-title">{copy.title}</h1>
  <p>{copy.lead}</p>
  <section aria-label={copy.experiences} className="guest-experiences">
   {([{title:copy.chart,body:copy.chartBody},{title:copy.dream,body:copy.dreamBody},{title:copy.chat,body:copy.chatBody}]).map(item=><details key={item.title}><summary>{item.title}</summary><p>{item.body}</p></details>)}
  </section>
  <div className="universe-actions"><a className="universe-signin" href="?account-mode=login#/account">{copy.signIn}</a><a className="universe-signup" href="?account-mode=signup#/account">{copy.signUp}</a></div>
 </section>
}
