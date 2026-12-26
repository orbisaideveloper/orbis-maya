import { useLocale } from './i18n'
import { parseResponseReference, receiptEnabled, type ResponseReference } from './ai/gateway'
import ReportAction from './ai/ReportAction'
import {deletionEnabled} from './privacy/deletion-api'

const words = {
  en: {
    privacy:'Privacy and account deletion', report:'Report AI response',
    notice:'Your device stores drafts, saved insights and charts. Account and cloud profiles use Orbis services. Place searches go to Open-Meteo. AI requests may include messages, dream details, chart facts and selected files sent to processing providers. Speech may use a device service. Avoid sensitive information.',
    deletionLink:'Open account deletion',
    deletion:'Account deletion is unavailable in this build. Clearing device history or signing out does not delete your Orbis account.',
    unavailable:'Reporting is unavailable in this build. No report has been sent. AI replies can be inaccurate. Do not rely on them for important decisions.',
  },
  hi: {
    privacy:'गोपनीयता और खाता हटाना', report:'AI जवाब की शिकायत',
    notice:'ड्राफ़्ट, सहेजे गए परिणाम और कुंडली डिवाइस पर रहते हैं। खाता और क्लाउड प्रोफ़ाइल Orbis पर हैं। स्थान खोज Open-Meteo को जाती है। AI सेवा को संदेश, सपने, कुंडली के तथ्य और चुनी फ़ाइलें भेजी जा सकती हैं। आवाज़ के लिए डिवाइस सेवा का उपयोग हो सकता है। संवेदनशील जानकारी न दें।',
    deletionLink:'खाता हटाने का अनुरोध',
    deletion:'इस संस्करण में खाता हटाने की सुविधा उपलब्ध नहीं है। इतिहास मिटाने या साइन आउट करने से Orbis खाता नहीं मिटता।',
    unavailable:'शिकायत की सुविधा उपलब्ध नहीं है। कुछ नहीं भेजा गया। AI गलत हो सकता है। महत्वपूर्ण निर्णय के लिए इस पर भरोसा न करें।',
  },
  bn: {
    privacy:'গোপনীয়তা ও অ্যাকাউন্ট মোছা', report:'AI উত্তর নিয়ে অভিযোগ',
    notice:'খসড়া, সংরক্ষিত ফল এবং জন্মছক ডিভাইসে থাকে। অ্যাকাউন্ট ও ক্লাউড প্রোফাইল Orbis পরিষেবা ব্যবহার করে। স্থান অনুসন্ধান Open-Meteo-তে যায়। AI পরিষেবায় বার্তা, স্বপ্ন, জন্মছকের তথ্য ও নির্বাচিত ফাইল পাঠানো হতে পারে। কণ্ঠের জন্য ডিভাইসের পরিষেবা ব্যবহৃত হতে পারে। সংবেদনশীল তথ্য দেবেন না।',
    deletionLink:'অ্যাকাউন্ট মোছার অনুরোধ',
    deletion:'এই সংস্করণে অ্যাকাউন্ট মোছার সুবিধা নেই। ইতিহাস মুছলে বা সাইন আউট করলে Orbis অ্যাকাউন্ট মুছবে না।',
    unavailable:'অভিযোগের সুবিধা নেই। কোনো অভিযোগ পাঠানো হয়নি। AI ভুল করতে পারে। গুরুত্বপূর্ণ সিদ্ধান্তে এর ওপর নির্ভর করবেন না।',
  },
}

export default function Safety({report = false,reference}: Readonly<{report?: boolean;reference?:ResponseReference}>) {
  const copy = words[useLocale()]
  const valid=receiptEnabled()?parseResponseReference(reference):null
  if(report)return <details className="settings-row"><summary>{copy.report}</summary>{valid?<ReportAction key={valid.responseId} reference={valid}/>:<p>{copy.unavailable}</p>}</details>
  return <details className="settings-row">
    <summary>{copy.privacy}</summary>
    <p>{copy.notice}</p>{deletionEnabled()?<a href="#/delete-account">{copy.deletionLink}</a>:<p>{copy.deletion}</p>}
  </details>
}
