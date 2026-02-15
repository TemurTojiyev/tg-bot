const axios = require("axios");
const cheerio = require("cheerio");
const TelegramBot = require("node-telegram-bot-api");
const { translate } = require("google-translate-api-x");

// --- SOZLAMALAR ---
const TG_TOKEN = "8505126445:AAFeySqdafPwFYPybjMfSPpeZSO_lolcYxA";
const MY_CHANNEL = "@xbet_apk_offical";
const MY_GROUP = "@pro_analytics_official";
const SOURCE_CHANNEL_URL = "https://t.me/s/zhfootballll";
const APK_LINK = "https://t.me/pro_analytics_official/83"; // Siz bergan APK posti linki

const bot = new TelegramBot(TG_TOKEN, { polling: false });

let lastPostId = null;
let isFirstRun = true;

// --- TARJIMA LUG'ATI ---
const footballDictionary = {
  Прогноз: "Bashorat",
  Ставка: "Tikish",
  Выигрыш: "G'alaba",
  Коэффициент: "Koeffitsient",
  Матч: "O'yin",
  Счет: "Hisob",
  Победа: "G'alaba",
  Ничья: "Durang",
  Угловые: "Burchak zarbalari",
  "Желтые карточки": "Sariq kartochkalar",
};

async function translateText(text) {
  try {
    if (!text || text.trim() === "") return "";
    let res = await translate(text, { from: "ru", to: "uz" });
    let translated = res.text;

    Object.keys(footballDictionary).forEach((key) => {
      const regex = new RegExp(key, "gi");
      translated = translated.replace(regex, footballDictionary[key]);
    });
    return translated;
  } catch (e) {
    return text;
  }
}

// --- FORMATLASH ---
function formatCaption(uzText, target) {
  let cleanText = uzText
    .replace(/GOAL24/gi, "PRO ANALYTICS")
    .replace(/@GOAL24Main/gi, MY_CHANNEL);

  // O'zaro reklama (Rus tilida so'raganingiz uchun)
  const promo =
    target === MY_CHANNEL
      ? `\n\n💬 <b>Обсуждение в группе:</b> ${MY_GROUP}`
      : `\n\n📢 <b>Основной канал:</b> ${MY_CHANNEL}`;

  // APK Reklamasi (Sizning linkingiz bilan)
  const apkAds = `\n\n⚡️ <b><a href="${APK_LINK}">СКАЧАТЬ 1XBET APK</a></b> ⚡️\n🔥 <i>Устанавливай и забирай бонус!</i> 👇`;

  return `⚽️ <b>PRO ANALYTICS NEWS</b>\n\n${cleanText}${promo}${apkAds}`;
}

async function sendPost(post) {
  const targets = [MY_CHANNEL, MY_GROUP];
  const translatedBody = await translateText(post.rawText);

  for (const target of targets) {
    try {
      const finalCaption = formatCaption(translatedBody, target);

      if (post.imageUrl) {
        const response = await axios.get(post.imageUrl, {
          responseType: "arraybuffer",
        });
        const buffer = Buffer.from(response.data, "binary");

        // YANGILANGAN FORMAT: Buffer va variantlar bitta ob'ekt ichida
        const fileOptions = {
          filename: "photo.jpg",
          contentType: "image/jpeg",
        };

        await bot.sendPhoto(
          target,
          buffer,
          {
            caption: finalCaption,
            parse_mode: "HTML",
          },
          fileOptions
        );
      } else {
        await bot.sendMessage(target, finalCaption, {
          parse_mode: "HTML",
          disable_web_page_preview: false,
        });
      }
    } catch (e) {
      console.error(`❌ Xato (${target}):`, e.message);
    }
  }
}

async function scrapeAndPost() {
  try {
    console.log("🔎 Postlar tekshirilmoqda...");
    const { data } = await axios.get(SOURCE_CHANNEL_URL, {
      headers: { "User-Agent": "Mozilla/5.0" },
    });
    const $ = cheerio.load(data);
    const allMessages = $(".tgme_widget_message_wrap");

    if (isFirstRun) {
      console.log("🚀 Boshlang'ich 10 ta post yuborilmoqda...");
      const initialPosts = allMessages.slice(-10);
      for (const el of initialPosts.get()) {
        const post = parseMessage($, el);
        if (post.postId) {
          await sendPost(post);
          lastPostId = post.postId;
          await new Promise((r) => setTimeout(r, 5000));
        }
      }
      isFirstRun = false;
      return;
    }

    const lastMessage = allMessages.last();
    const post = parseMessage($, lastMessage);

    if (post.postId && post.postId !== lastPostId) {
      console.log(`🆕 Yangi post: ${post.postId}`);
      await sendPost(post);
      lastPostId = post.postId;
    }
  } catch (error) {
    console.error("❌ Xato:", error.message);
  }
}

function parseMessage($, el) {
  const messageNode = $(el).find(".tgme_widget_message");
  const postId = messageNode.attr("data-post");
  let postText = $(el).find(".tgme_widget_message_text").html() || "";
  let rawText = postText
    .replace(/<br\s*[\/]?>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  const photoElement = $(el).find(".tgme_widget_message_photo_wrap");
  const style = photoElement.attr("style");
  let imageUrl = style?.match(/url\(['"]?(.*?)['"]?\)/)?.[1] || null;

  return { postId, rawText, imageUrl };
}

setInterval(scrapeAndPost, 3600000);
scrapeAndPost();

console.log("🚀 Bot APK linki bilan ishga tushdi!");
