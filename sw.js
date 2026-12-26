/*
  Кэш сайта: повторные заходы быстрые, без сети открывается сохранённая копия.

  Страницы (HTML) — сначала сеть; если она молчит дольше PAGE_WAIT или её нет — копия.
  Файлы с ?v=<хеш> (js, css, шрифты) — сначала копия: новое содержимое всегда приходит под новым адресом.
  Фото — сначала копия, пока её хеш совпадает с PHOTOS. MD-файлы, чужие адреса и всё остальное идут мимо.

  Сломалось? Поставьте OFF = true, выполните node tools/build.js и опубликуйте: при следующем заходе
  у каждого этот кэш удалится сам, сайт будет работать как обычный.
*/
"use strict";

var OFF = false;

/* build:begin — пишет tools/build.js, руками не править */
var VERSION = "0a583cb317";
var FILES = {
  "assets/app.js": "6f2efdabd1",
  "assets/fonts/sans-cyrillic.woff2": "3c4951c73a",
  "assets/fonts/sans-greek.woff2": "bba3b55c4a",
  "assets/fonts/sans-latin.woff2": "c9c377bf13",
  "assets/fonts/serif-cyrillic.woff2": "dae7d7b41a",
  "assets/fonts/serif-greek.woff2": "3772a08774",
  "assets/fonts/serif-latin.woff2": "75688286c5",
  "assets/gate.js": "4f5b54f6a3",
  "assets/start.js": "588da798b2",
  "assets/style.css": "061beb3022",
  "data/preparaty.js": "6b8fc8fea9",
  "data/voprosy.js": "46f3425846",
  "k2/data/preparaty.js": "e38412ee29",
  "k2/data/voprosy.js": "6973ea1982"
};
var PHOTOS = {
  "img/macro/": {"ma-1.jpg":"8f99ad","ma-12.jpg":"fefd23","ma-138.jpg":"03e154","ma-15.jpg":"16b2dd","ma-16.jpg":"18bfa6","ma-17.jpg":"a8ca5e","ma-18.jpg":"d496d1","ma-19.jpg":"6c7bf9","ma-2.jpg":"ad88c9","ma-20.jpg":"45fd0e","ma-22.jpg":"56711f","ma-24.jpg":"b2be23","ma-26.jpg":"86f1e2","ma-27.jpg":"df6369","ma-29.jpg":"284757","ma-30.jpg":"36983d","ma-4.jpg":"f07213","ma-6.jpg":"1d8321","ma-7.jpg":"1089a0","ma-82.jpg":"5d72cd"},
  "img/macro-fc/": {"ma-1.jpg":"e190eb","ma-12.jpg":"724043","ma-138.jpg":"8c460d","ma-15.jpg":"895637","ma-16.jpg":"e589d9","ma-17.jpg":"43c650","ma-18.jpg":"4dc53b","ma-19.jpg":"b9d273","ma-2.jpg":"08d8dd","ma-20.jpg":"e177df","ma-22.jpg":"c07a4e","ma-24.jpg":"3907a6","ma-26.jpg":"04e615","ma-27.jpg":"5f8966","ma-29.jpg":"8b7a36","ma-30.jpg":"bd880f","ma-4.jpg":"627b60","ma-6.jpg":"73d3a1","ma-7.jpg":"3cbea0","ma-82.jpg":"6dd8a2"},
  "img/src/": {"mi-16-0.jpg":"8c520e","mi-18-0.jpg":"890496","mi-21-0.jpg":"629643","mi-21-1.jpg":"85cc36","mi-23-0.jpg":"8723fc","mi-26-0.jpg":"a2e3d5","mi-26-1.jpg":"9b6dfa","mi-31-0.jpg":"67d1b0","mi-31-1.jpg":"e77ddf","mi-32-0.jpg":"24b08f","mi-32-1.jpg":"37d84a","mi-4-0.jpg":"8b1ea7","mi-42-0.jpg":"5cf0f4","mi-42-1.jpg":"f71bc0","mi-45-0.jpg":"df7d7c","mi-45-1.jpg":"db700f","mi-5-0.jpg":"152ad7","mi-5-1.jpg":"b9ccd9","mi-51-0.jpg":"82791a","mi-51-1.jpg":"c7f61e","mi-53-0.jpg":"125f53","mi-53-1.jpg":"282009","mi-53-2.jpg":"3f506f","mi-57-0.jpg":"0bc4a0","mi-6-0.jpg":"7e4254","mi-6-1.jpg":"204d9d","mi-61-0.jpg":"430d1a","mi-61-1.jpg":"5e9e73","mi-61-2.jpg":"d5045d","mi-63-0.jpg":"4f4be0","mi-63-1.jpg":"8f8671"},
  "img/star/": {"ma-8-micro.jpg":"3dd116","mi-2-a.jpg":"1fb6a5","mi-2-b.jpg":"44a58b","mi-4.jpg":"cd320d"},
  "img/web/macro/": {"ma-1-480.webp":"b03f1c","ma-1-800.webp":"3e526d","ma-1-t.webp":"5dd53c","ma-12-480.webp":"e13802","ma-12-800.webp":"3c73a3","ma-12-t.webp":"f141a7","ma-138-480.webp":"7df715","ma-138-800.webp":"d13e6c","ma-138-t.webp":"e4937f","ma-15-480.webp":"a929bb","ma-15-800.webp":"35fdcf","ma-15-t.webp":"422e28","ma-16-480.webp":"15d5d7","ma-16-800.webp":"0e0fe8","ma-16-t.webp":"220b57","ma-17-480.webp":"d416e8","ma-17-800.webp":"bde78e","ma-17-t.webp":"980f19","ma-18-800.webp":"8a6f2d","ma-18-t.webp":"7de4ea","ma-19-480.webp":"5d5e31","ma-19-800.webp":"3e23e4","ma-19-t.webp":"3a9e83","ma-2-480.webp":"5c6cdd","ma-2-800.webp":"09eddc","ma-2-t.webp":"7726e2","ma-20-480.webp":"35050d","ma-20-800.webp":"4efdbb","ma-20-t.webp":"b5156d","ma-22-480.webp":"c23700","ma-22-800.webp":"03ad5b","ma-22-t.webp":"2e6b40","ma-24-480.webp":"f6b5f1","ma-24-800.webp":"9798b0","ma-24-t.webp":"2c9d5d","ma-26-480.webp":"666050","ma-26-800.webp":"a91584","ma-26-t.webp":"630000","ma-27-480.webp":"509657","ma-27-800.webp":"795e01","ma-27-t.webp":"f4822c","ma-29-480.webp":"21b0f6","ma-29-800.webp":"3ad47c","ma-29-t.webp":"f54c44","ma-30-480.webp":"5d723f","ma-30-800.webp":"f636d4","ma-30-t.webp":"0440f0","ma-4-480.webp":"622d68","ma-4-800.webp":"1ff246","ma-4-t.webp":"d02b75","ma-6-480.webp":"cec8fb","ma-6-800.webp":"571a58","ma-6-t.webp":"c1afaa","ma-7-480.webp":"84d9e0","ma-7-800.webp":"653d66","ma-7-t.webp":"191327","ma-82-480.webp":"27b56a","ma-82-800.webp":"43b1e6","ma-82-t.webp":"fb59b1"},
  "img/web/macro-fc/": {"ma-1-480.webp":"4f02d3","ma-1-800.webp":"3b6416","ma-1-t.webp":"249923","ma-12-480.webp":"e2d413","ma-12-800.webp":"157c11","ma-12-t.webp":"d12660","ma-138-480.webp":"af24af","ma-138-800.webp":"c47f32","ma-138-t.webp":"9a3549","ma-15-480.webp":"023c2d","ma-15-800.webp":"943bf3","ma-15-t.webp":"48c3b8","ma-16-480.webp":"483625","ma-16-800.webp":"b7d4aa","ma-16-t.webp":"3c1154","ma-17-480.webp":"7c4576","ma-17-800.webp":"f17abd","ma-17-t.webp":"83ccb1","ma-18-800.webp":"4cec16","ma-18-t.webp":"756f08","ma-19-480.webp":"899912","ma-19-800.webp":"80f339","ma-19-t.webp":"f9b213","ma-2-480.webp":"a0f8d9","ma-2-800.webp":"1b355f","ma-2-t.webp":"c7f243","ma-20-480.webp":"61d0ab","ma-20-800.webp":"1df5ec","ma-20-t.webp":"e89552","ma-22-480.webp":"4aa157","ma-22-800.webp":"638943","ma-22-t.webp":"786d23","ma-24-480.webp":"fb9dec","ma-24-800.webp":"74c6a7","ma-24-t.webp":"78fb3a","ma-26-480.webp":"1824cc","ma-26-800.webp":"ef38d9","ma-26-t.webp":"61792f","ma-27-480.webp":"a2a7af","ma-27-800.webp":"e7fa4d","ma-27-t.webp":"c58372","ma-29-480.webp":"f1ba64","ma-29-800.webp":"da6302","ma-29-t.webp":"952c8a","ma-30-480.webp":"bed3df","ma-30-800.webp":"e4e2a5","ma-30-t.webp":"30b5c3","ma-4-480.webp":"ba33da","ma-4-800.webp":"bc2838","ma-4-t.webp":"1d98d5","ma-6-480.webp":"10cd4a","ma-6-800.webp":"382857","ma-6-t.webp":"293351","ma-7-480.webp":"c2f35c","ma-7-800.webp":"a386cb","ma-7-t.webp":"bea9f8","ma-82-480.webp":"e23fab","ma-82-800.webp":"73b420","ma-82-t.webp":"e6a6cd"},
  "img/web/src/": {"mi-16-0-480.webp":"31b5f6","mi-16-0-800.webp":"3aa3e5","mi-16-0-t.webp":"d93449","mi-18-0-1080.webp":"7935fe","mi-18-0-480.webp":"25a2a3","mi-18-0-800.webp":"c289c6","mi-18-0-t.webp":"f190ad","mi-21-0-1080.webp":"b500a7","mi-21-0-480.webp":"1aeb89","mi-21-0-800.webp":"0c23a6","mi-21-0-t.webp":"482b0a","mi-21-1-480.webp":"68371e","mi-21-1-800.webp":"93878b","mi-21-1-t.webp":"d59424","mi-23-0-1080.webp":"ac726e","mi-23-0-480.webp":"d3f236","mi-23-0-800.webp":"ee9999","mi-23-0-t.webp":"46e2a4","mi-26-0-1080.webp":"99352b","mi-26-0-480.webp":"85aa9c","mi-26-0-800.webp":"86fd0c","mi-26-0-t.webp":"92159a","mi-26-1-1080.webp":"be49f0","mi-26-1-480.webp":"6d7d19","mi-26-1-800.webp":"02c1f9","mi-26-1-t.webp":"0c1a65","mi-31-0-480.webp":"2dfecf","mi-31-0-800.webp":"d462bd","mi-31-0-t.webp":"1062ac","mi-31-1-480.webp":"22f216","mi-31-1-800.webp":"b4b512","mi-31-1-t.webp":"4b1e5c","mi-32-0-1080.webp":"ec36b5","mi-32-0-480.webp":"743138","mi-32-0-800.webp":"a82120","mi-32-0-t.webp":"2a3fe9","mi-32-1-1080.webp":"639a2b","mi-32-1-480.webp":"b94abb","mi-32-1-800.webp":"86b37c","mi-32-1-t.webp":"f47c5d","mi-4-0-1080.webp":"c9eb40","mi-4-0-480.webp":"9ad395","mi-4-0-800.webp":"c95b29","mi-4-0-t.webp":"465dc1","mi-42-0-1080.webp":"e5142f","mi-42-0-480.webp":"596973","mi-42-0-800.webp":"26947d","mi-42-0-t.webp":"feb92c","mi-42-1-1080.webp":"1d9205","mi-42-1-480.webp":"31f62c","mi-42-1-800.webp":"32f1f8","mi-42-1-t.webp":"1b89bb","mi-45-0-1080.webp":"3122dc","mi-45-0-480.webp":"203cdd","mi-45-0-800.webp":"4087f0","mi-45-0-t.webp":"498d6b","mi-45-1-480.webp":"6db6eb","mi-45-1-800.webp":"2c1c5c","mi-45-1-t.webp":"f8299b","mi-5-0-1080.webp":"6519eb","mi-5-0-480.webp":"91ba65","mi-5-0-800.webp":"04d660","mi-5-0-t.webp":"0f486e","mi-5-1-1080.webp":"013a92","mi-5-1-480.webp":"4e3f7a","mi-5-1-800.webp":"e87799","mi-5-1-t.webp":"df579a","mi-51-0-1080.webp":"972abc","mi-51-0-480.webp":"235853","mi-51-0-800.webp":"6c0447","mi-51-0-t.webp":"5fc82e","mi-51-1-1080.webp":"894bab","mi-51-1-480.webp":"bea14e","mi-51-1-800.webp":"75956d","mi-51-1-t.webp":"a911a5","mi-53-0-480.webp":"0aca2a","mi-53-0-800.webp":"b7911b","mi-53-0-t.webp":"b63f78","mi-53-1-480.webp":"a9496e","mi-53-1-800.webp":"969549","mi-53-1-t.webp":"c34d55","mi-53-2-1080.webp":"ab55aa","mi-53-2-480.webp":"560e1f","mi-53-2-800.webp":"29385b","mi-53-2-t.webp":"9e9b6e","mi-57-0-1080.webp":"a840f5","mi-57-0-480.webp":"2154f8","mi-57-0-800.webp":"7df98a","mi-57-0-t.webp":"54c104","mi-6-0-480.webp":"cf7e6e","mi-6-0-800.webp":"38cce4","mi-6-0-t.webp":"473bd8","mi-6-1-480.webp":"62e980","mi-6-1-800.webp":"89bf95","mi-6-1-t.webp":"f73d15","mi-61-0-1080.webp":"788313","mi-61-0-480.webp":"f6a18c","mi-61-0-800.webp":"2932e4","mi-61-0-t.webp":"2853d4","mi-61-1-1080.webp":"875690","mi-61-1-480.webp":"de2399","mi-61-1-800.webp":"669483","mi-61-1-t.webp":"9ba00a","mi-61-2-1080.webp":"13f162","mi-61-2-480.webp":"953f20","mi-61-2-800.webp":"f138e5","mi-61-2-t.webp":"85f520","mi-63-0-1080.webp":"bf4be7","mi-63-0-480.webp":"60c1b1","mi-63-0-800.webp":"9c2fcf","mi-63-0-t.webp":"36c977","mi-63-1-1080.webp":"081798","mi-63-1-480.webp":"834389","mi-63-1-800.webp":"962b58","mi-63-1-t.webp":"544beb"},
  "img/web/star/": {"ma-8-micro-1080.webp":"59d286","ma-8-micro-480.webp":"8ab43c","ma-8-micro-800.webp":"393426","ma-8-micro-t.webp":"653871","mi-2-a-1080.webp":"098752","mi-2-a-480.webp":"228a31","mi-2-a-800.webp":"fead2f","mi-2-a-t.webp":"4c5c20","mi-2-b-1080.webp":"23c8bf","mi-2-b-480.webp":"4645c6","mi-2-b-800.webp":"17e3b7","mi-2-b-t.webp":"86d805","mi-4-1080.webp":"8a2b7b","mi-4-480.webp":"605c2a","mi-4-800.webp":"1d63cf","mi-4-t.webp":"32f214"},
  "k2/img/macro/": {"ma-104.jpg":"0d43fb","ma-120.jpg":"dfc2e0","ma-121.jpg":"b8f6e3","ma-32.jpg":"93ec56","ma-34.jpg":"23e2b4","ma-35.jpg":"4c65ee","ma-36.jpg":"37cd03","ma-41-2.jpg":"552b9b","ma-41.jpg":"633cc1","ma-42-2.jpg":"0f2a9d","ma-42-3.jpg":"2895d4","ma-42.jpg":"5f7d0b","ma-46.jpg":"db8a9a","ma-48-2.jpg":"d281e0","ma-48.jpg":"d46099","ma-49.jpg":"281abd","ma-51.jpg":"416722","ma-52.jpg":"79a5e3","ma-54.jpg":"36cce8","ma-55-2.jpg":"80108d","ma-55.jpg":"3c612b","ma-58-2.jpg":"f7f21e","ma-58.jpg":"213be4","ma-59.jpg":"53a06f","ma-61.jpg":"e33f59","ma-62-2.jpg":"6e2924","ma-62.jpg":"274888","ma-64.jpg":"7d6ff9","ma-65.jpg":"b9b682","ma-66.jpg":"b01472","ma-68.jpg":"5d2915","ma-81-2.jpg":"bbc9ae","ma-81.jpg":"1680af","ma-82.jpg":"8cac8b","ma-9.jpg":"c944a0"},
  "k2/img/macro-fc/": {"ma-104.jpg":"7aada3","ma-120.jpg":"7f660b","ma-121.jpg":"04fb04","ma-32.jpg":"2c02de","ma-34.jpg":"3ce33f","ma-35.jpg":"3d704f","ma-36.jpg":"37cd03","ma-41-2.jpg":"2e827b","ma-41.jpg":"0c33c5","ma-42-2.jpg":"0f2a9d","ma-42-3.jpg":"56b820","ma-42.jpg":"57f9cd","ma-46.jpg":"661e34","ma-48-2.jpg":"d281e0","ma-48.jpg":"d46099","ma-49.jpg":"874485","ma-51.jpg":"aa5f32","ma-52.jpg":"79a5e3","ma-54.jpg":"c68805","ma-55-2.jpg":"dca8b9","ma-55.jpg":"faa8af","ma-58-2.jpg":"f7f21e","ma-58.jpg":"5a564c","ma-59.jpg":"8eb67c","ma-61.jpg":"99febc","ma-62-2.jpg":"6e2924","ma-62.jpg":"1b2a81","ma-64.jpg":"236eb3","ma-65.jpg":"6ef786","ma-66.jpg":"2279b2","ma-68.jpg":"5d2915","ma-81-2.jpg":"03f95c","ma-81.jpg":"024bab","ma-82.jpg":"a61167","ma-9.jpg":"c023f6"},
  "k2/img/micro/": {"mi-101-0.jpg":"3f3589","mi-101-1.jpg":"af1787","mi-101-2.jpg":"198e1e","mi-103-0.jpg":"b19d18","mi-103-1.jpg":"e5b85b","mi-103-3.jpg":"2fc1c6","mi-107-1.jpg":"f9a57d","mi-107-2.jpg":"ab69d8","mi-108-0.jpg":"f37709","mi-108-1.jpg":"74163b","mi-113-0.jpg":"ce9d11","mi-113-1.jpg":"13a70a","mi-113-2.jpg":"f674df","mi-114-0.jpg":"190a44","mi-114-1.jpg":"c0256e","mi-116-0.jpg":"539535","mi-116-1.jpg":"13dec8","mi-117-0.jpg":"74fdb3","mi-117-1.jpg":"b7261b","mi-120g-0.jpg":"c082c5","mi-120g-1.jpg":"314b31","mi-120g-2.jpg":"4a7054","mi-131-0.jpg":"dcc1a5","mi-131-1.jpg":"3f558c","mi-131-2.jpg":"937105","mi-131-3.jpg":"e16298","mi-131-4.jpg":"cfd654","mi-139-0.jpg":"2bac59","mi-139-1.jpg":"7b2266","mi-139-2.jpg":"1f87d6","mi-139-3.jpg":"762061","mi-15-0.jpg":"a29005","mi-15-1.jpg":"bbd1aa","mi-209-0.jpg":"6829ee","mi-209-1.jpg":"79dd6b","mi-225-0.jpg":"de7679","mi-225-1.jpg":"606a00","mi-225-2.jpg":"9f4c8c","mi-302-0.jpg":"7fa132","mi-302-1.jpg":"e44b88","mi-302-2.jpg":"d42cbd","mi-302-3.jpg":"21fabe","mi-305-0.jpg":"3e150c","mi-305-1.jpg":"93e5a8","mi-66-0.jpg":"0d73bc","mi-66-1.jpg":"1441e6","mi-66-2.jpg":"34de7d","mi-66-3.jpg":"db2ec8","mi-80-0.jpg":"765181","mi-80-1.jpg":"51aeb0","mi-80-2.jpg":"5974d3","mi-84-0.jpg":"b3c618","mi-84-1.jpg":"a1eada","mi-84-2.jpg":"ac225f","mi-86-0.jpg":"d8df67","mi-86-1.jpg":"ef08e7","mi-86-2.jpg":"19a1c9","mi-86-3.jpg":"25329e","mi-88-0.jpg":"076b80","mi-88-1.jpg":"57eb6d","mi-88-2.jpg":"bd47c8","mi-88-3.jpg":"f7b459","mi-98-0.jpg":"aecc69","mi-98-1.jpg":"8adc76","mi-98-2.jpg":"75cab9"},
  "k2/img/web/macro/": {"ma-104-480.webp":"5e1010","ma-104-800.webp":"6c2ddd","ma-104-t.webp":"795e9a","ma-120-480.webp":"f35be2","ma-120-800.webp":"120cc6","ma-120-t.webp":"e424b1","ma-121-480.webp":"48883a","ma-121-800.webp":"63609d","ma-121-t.webp":"a0ce82","ma-32-480.webp":"553a95","ma-32-800.webp":"e6b1e9","ma-32-t.webp":"806053","ma-34-480.webp":"33d257","ma-34-800.webp":"21cab2","ma-34-t.webp":"77c0b0","ma-35-480.webp":"3c76e4","ma-35-800.webp":"b74c58","ma-35-t.webp":"27697b","ma-36-480.webp":"61e7f8","ma-36-800.webp":"39fb98","ma-36-t.webp":"58197b","ma-41-2-480.webp":"9de699","ma-41-2-800.webp":"1346bd","ma-41-2-t.webp":"623a8c","ma-41-480.webp":"0c7ed5","ma-41-800.webp":"d0fc94","ma-41-t.webp":"c0fdde","ma-42-2-480.webp":"0c1142","ma-42-2-800.webp":"9bb658","ma-42-2-t.webp":"dce051","ma-42-3-480.webp":"cdcb59","ma-42-3-800.webp":"3d9e2b","ma-42-3-t.webp":"7567d1","ma-42-480.webp":"e1fef2","ma-42-800.webp":"6e7818","ma-42-t.webp":"d748be","ma-46-480.webp":"71d95a","ma-46-800.webp":"083fe2","ma-46-t.webp":"35eeaf","ma-48-2-480.webp":"1bbfe1","ma-48-2-800.webp":"66fde4","ma-48-2-t.webp":"7cf8fe","ma-48-480.webp":"72b0eb","ma-48-800.webp":"5c43b1","ma-48-t.webp":"225469","ma-49-480.webp":"346e09","ma-49-800.webp":"435000","ma-49-t.webp":"737d81","ma-51-480.webp":"89cb11","ma-51-800.webp":"26d2da","ma-51-t.webp":"20f2d1","ma-52-480.webp":"650fce","ma-52-800.webp":"5c4765","ma-52-t.webp":"0591b6","ma-54-480.webp":"afaf0e","ma-54-800.webp":"a51ebb","ma-54-t.webp":"572980","ma-55-2-480.webp":"0a24ea","ma-55-2-800.webp":"b74922","ma-55-2-t.webp":"321622","ma-55-480.webp":"063f9c","ma-55-800.webp":"64fd72","ma-55-t.webp":"ca70bc","ma-58-2-480.webp":"c52133","ma-58-2-800.webp":"fdc082","ma-58-2-t.webp":"2ad324","ma-58-480.webp":"17b9c3","ma-58-800.webp":"68a99b","ma-58-t.webp":"cbac19","ma-59-480.webp":"7f01ab","ma-59-800.webp":"f5eb8f","ma-59-t.webp":"0ca0bd","ma-61-480.webp":"fe2f85","ma-61-800.webp":"2c4142","ma-61-t.webp":"f33783","ma-62-2-480.webp":"9d8480","ma-62-2-800.webp":"9b45bc","ma-62-2-t.webp":"a3a1b8","ma-62-480.webp":"54ce1b","ma-62-800.webp":"78e855","ma-62-t.webp":"6fbfb1","ma-64-480.webp":"d10b51","ma-64-800.webp":"ce3840","ma-64-t.webp":"d6d3a5","ma-65-480.webp":"6ad96e","ma-65-800.webp":"728020","ma-65-t.webp":"1a842d","ma-66-480.webp":"7cd206","ma-66-800.webp":"67596a","ma-66-t.webp":"59a88e","ma-68-480.webp":"c655ce","ma-68-800.webp":"82c5c1","ma-68-t.webp":"e38af7","ma-81-2-480.webp":"53a5b9","ma-81-2-800.webp":"1c0b48","ma-81-2-t.webp":"a768a7","ma-81-480.webp":"d49a19","ma-81-800.webp":"87df8d","ma-81-t.webp":"f81548","ma-82-480.webp":"4b4059","ma-82-800.webp":"ec0b24","ma-82-t.webp":"413a16","ma-9-480.webp":"5ccb7f","ma-9-800.webp":"3094be","ma-9-t.webp":"83ff75"},
  "k2/img/web/macro-fc/": {"ma-104-480.webp":"6d7ab9","ma-104-800.webp":"7c3134","ma-104-t.webp":"892b67","ma-120-480.webp":"f12483","ma-120-800.webp":"1c04e7","ma-120-t.webp":"6e5558","ma-121-480.webp":"ddc660","ma-121-800.webp":"ccdff5","ma-121-t.webp":"167a5b","ma-32-480.webp":"75d1c2","ma-32-800.webp":"ff02ed","ma-32-t.webp":"fc314e","ma-34-480.webp":"e1ab5e","ma-34-800.webp":"71713a","ma-34-t.webp":"b422b6","ma-35-480.webp":"78f95a","ma-35-800.webp":"da13ef","ma-35-t.webp":"201f5e","ma-36-480.webp":"61e7f8","ma-36-800.webp":"39fb98","ma-36-t.webp":"58197b","ma-41-2-480.webp":"8c24a6","ma-41-2-800.webp":"361b63","ma-41-2-t.webp":"f165ce","ma-41-480.webp":"4bb448","ma-41-800.webp":"9cf31d","ma-41-t.webp":"6d1570","ma-42-2-480.webp":"0c1142","ma-42-2-800.webp":"9bb658","ma-42-2-t.webp":"dce051","ma-42-3-480.webp":"f6d45f","ma-42-3-800.webp":"48187d","ma-42-3-t.webp":"d22769","ma-42-480.webp":"1aa285","ma-42-800.webp":"88c2ae","ma-42-t.webp":"d638b8","ma-46-480.webp":"d6c464","ma-46-800.webp":"14e67d","ma-46-t.webp":"e93825","ma-48-2-480.webp":"1bbfe1","ma-48-2-800.webp":"66fde4","ma-48-2-t.webp":"7cf8fe","ma-48-480.webp":"72b0eb","ma-48-800.webp":"5c43b1","ma-48-t.webp":"225469","ma-49-480.webp":"9d2745","ma-49-800.webp":"105001","ma-49-t.webp":"709024","ma-51-480.webp":"72dab5","ma-51-800.webp":"5b5e0c","ma-51-t.webp":"b4a571","ma-52-480.webp":"650fce","ma-52-800.webp":"5c4765","ma-52-t.webp":"0591b6","ma-54-480.webp":"177e5c","ma-54-800.webp":"2da0f9","ma-54-t.webp":"b30c68","ma-55-2-480.webp":"39e08a","ma-55-2-800.webp":"890985","ma-55-2-t.webp":"0fe446","ma-55-480.webp":"52b930","ma-55-800.webp":"c49c62","ma-55-t.webp":"9a7c45","ma-58-2-480.webp":"c52133","ma-58-2-800.webp":"fdc082","ma-58-2-t.webp":"2ad324","ma-58-480.webp":"921c4b","ma-58-800.webp":"d0229c","ma-58-t.webp":"847919","ma-59-480.webp":"36b0dd","ma-59-800.webp":"1e5aa8","ma-59-t.webp":"0f4297","ma-61-480.webp":"35c546","ma-61-800.webp":"7647ea","ma-61-t.webp":"bbbd85","ma-62-2-480.webp":"9d8480","ma-62-2-800.webp":"9b45bc","ma-62-2-t.webp":"a3a1b8","ma-62-480.webp":"a110cd","ma-62-800.webp":"4c90ea","ma-62-t.webp":"c2f440","ma-64-480.webp":"19797d","ma-64-800.webp":"2ab35c","ma-64-t.webp":"807978","ma-65-480.webp":"b513b4","ma-65-800.webp":"e56b9f","ma-65-t.webp":"3cca66","ma-66-480.webp":"1fcb3f","ma-66-800.webp":"0106e8","ma-66-t.webp":"6f06cf","ma-68-480.webp":"c655ce","ma-68-800.webp":"82c5c1","ma-68-t.webp":"e38af7","ma-81-2-480.webp":"ee6019","ma-81-2-800.webp":"5981e1","ma-81-2-t.webp":"90ff6b","ma-81-480.webp":"52f26a","ma-81-800.webp":"e6a3cd","ma-81-t.webp":"6dc715","ma-82-480.webp":"67dbc9","ma-82-800.webp":"9f07d9","ma-82-t.webp":"4a78f7","ma-9-480.webp":"378e5e","ma-9-800.webp":"32c55a","ma-9-t.webp":"83354d"},
  "k2/img/web/micro/": {"mi-101-0-480.webp":"853cef","mi-101-0-800.webp":"7e9472","mi-101-0-t.webp":"705a23","mi-101-1-480.webp":"59dee3","mi-101-1-800.webp":"a6816d","mi-101-1-t.webp":"a25207","mi-101-2-480.webp":"ad54ad","mi-101-2-800.webp":"fd84fc","mi-101-2-t.webp":"a28186","mi-103-0-480.webp":"0a7728","mi-103-0-800.webp":"0b479e","mi-103-0-t.webp":"490969","mi-103-1-480.webp":"89e8bd","mi-103-1-800.webp":"b69edd","mi-103-1-t.webp":"88b475","mi-103-3-480.webp":"b44f1d","mi-103-3-800.webp":"01e88e","mi-103-3-t.webp":"a9e9b3","mi-107-1-480.webp":"bea71d","mi-107-1-800.webp":"39703e","mi-107-1-t.webp":"ddea34","mi-107-2-480.webp":"76fb54","mi-107-2-800.webp":"058c8c","mi-107-2-t.webp":"cb8cd8","mi-108-0-480.webp":"e3352e","mi-108-0-800.webp":"9e2416","mi-108-0-t.webp":"de86b1","mi-108-1-480.webp":"87c62d","mi-108-1-800.webp":"7c551a","mi-108-1-t.webp":"cfd2f0","mi-113-0-480.webp":"abc077","mi-113-0-800.webp":"8c39e0","mi-113-0-t.webp":"fbd1ec","mi-113-1-480.webp":"6d088e","mi-113-1-800.webp":"93049f","mi-113-1-t.webp":"bda2a7","mi-113-2-480.webp":"3bc1c1","mi-113-2-800.webp":"3b4643","mi-113-2-t.webp":"34fac0","mi-114-0-480.webp":"de209b","mi-114-0-800.webp":"e72c95","mi-114-0-t.webp":"e38777","mi-114-1-480.webp":"ed2bb0","mi-114-1-800.webp":"9134ee","mi-114-1-t.webp":"ad419b","mi-116-0-480.webp":"40f614","mi-116-0-800.webp":"9eaa68","mi-116-0-t.webp":"87b35b","mi-116-1-480.webp":"01d41f","mi-116-1-800.webp":"db620c","mi-116-1-t.webp":"ec6ed1","mi-117-0-480.webp":"7d2d2d","mi-117-0-800.webp":"61be75","mi-117-0-t.webp":"5730b5","mi-117-1-480.webp":"bdf116","mi-117-1-800.webp":"e54cf7","mi-117-1-t.webp":"1e846e","mi-120g-0-480.webp":"da34c5","mi-120g-0-800.webp":"20a77a","mi-120g-0-t.webp":"f69367","mi-120g-1-480.webp":"56ee64","mi-120g-1-800.webp":"42753b","mi-120g-1-t.webp":"5c338e","mi-120g-2-480.webp":"28663e","mi-120g-2-800.webp":"03ad86","mi-120g-2-t.webp":"62980e","mi-131-0-480.webp":"484c72","mi-131-0-800.webp":"56021e","mi-131-0-t.webp":"17d00e","mi-131-1-480.webp":"f4cc9e","mi-131-1-800.webp":"88bb24","mi-131-1-t.webp":"321ebe","mi-131-2-480.webp":"e0b589","mi-131-2-800.webp":"d6d90c","mi-131-2-t.webp":"90ceb1","mi-131-3-480.webp":"41b57a","mi-131-3-800.webp":"4eb893","mi-131-3-t.webp":"eaef14","mi-131-4-480.webp":"73a83f","mi-131-4-800.webp":"240a57","mi-131-4-t.webp":"a660fe","mi-139-0-480.webp":"ae16c2","mi-139-0-800.webp":"5a3fc1","mi-139-0-t.webp":"fce0fe","mi-139-1-480.webp":"c53e88","mi-139-1-800.webp":"356727","mi-139-1-t.webp":"418c19","mi-139-2-480.webp":"8fb5dc","mi-139-2-800.webp":"4649da","mi-139-2-t.webp":"f08fe7","mi-139-3-480.webp":"cb9003","mi-139-3-800.webp":"f69178","mi-139-3-t.webp":"06c9f8","mi-15-0-480.webp":"17a7c1","mi-15-0-800.webp":"131e3e","mi-15-0-t.webp":"a1c718","mi-15-1-480.webp":"968e39","mi-15-1-800.webp":"7c0ebf","mi-15-1-t.webp":"642007","mi-209-0-480.webp":"e89832","mi-209-0-800.webp":"2770e1","mi-209-0-t.webp":"3a0526","mi-209-1-480.webp":"97397f","mi-209-1-800.webp":"56d451","mi-209-1-t.webp":"049c1c","mi-225-0-480.webp":"4222be","mi-225-0-800.webp":"144d3d","mi-225-0-t.webp":"fcab1d","mi-225-1-480.webp":"173165","mi-225-1-800.webp":"a2cbd9","mi-225-1-t.webp":"e397c3","mi-225-2-480.webp":"737c0c","mi-225-2-800.webp":"7e14dc","mi-225-2-t.webp":"156d66","mi-302-0-480.webp":"5d50fb","mi-302-0-800.webp":"390936","mi-302-0-t.webp":"dc0f23","mi-302-1-480.webp":"eec577","mi-302-1-800.webp":"1dc3da","mi-302-1-t.webp":"20d4ee","mi-302-2-480.webp":"55fb01","mi-302-2-800.webp":"f226cc","mi-302-2-t.webp":"c594e8","mi-302-3-480.webp":"1189b9","mi-302-3-800.webp":"7993b6","mi-302-3-t.webp":"e79bec","mi-305-0-480.webp":"a2f51c","mi-305-0-800.webp":"338e3e","mi-305-0-t.webp":"2763e3","mi-305-1-480.webp":"3b6988","mi-305-1-800.webp":"088883","mi-305-1-t.webp":"cb47b8","mi-66-0-480.webp":"f21bb8","mi-66-0-800.webp":"475364","mi-66-0-t.webp":"484ce9","mi-66-1-480.webp":"972e0c","mi-66-1-800.webp":"6b7a9a","mi-66-1-t.webp":"bcdd1f","mi-66-2-480.webp":"ab127d","mi-66-2-800.webp":"5f3455","mi-66-2-t.webp":"25d6ce","mi-66-3-480.webp":"80318c","mi-66-3-800.webp":"4f1d66","mi-66-3-t.webp":"b3c6e5","mi-80-0-480.webp":"d57702","mi-80-0-800.webp":"5602cd","mi-80-0-t.webp":"de992d","mi-80-1-480.webp":"8eb9ae","mi-80-1-800.webp":"e329e5","mi-80-1-t.webp":"7488c1","mi-80-2-480.webp":"270570","mi-80-2-800.webp":"e7373f","mi-80-2-t.webp":"3b4313","mi-84-0-480.webp":"ab4200","mi-84-0-800.webp":"96fdb9","mi-84-0-t.webp":"531504","mi-84-1-480.webp":"4daaa2","mi-84-1-800.webp":"69c89a","mi-84-1-t.webp":"d9fc16","mi-84-2-480.webp":"e5b57a","mi-84-2-800.webp":"b2bda6","mi-84-2-t.webp":"e93481","mi-86-0-480.webp":"6a468b","mi-86-0-800.webp":"7a72e6","mi-86-0-t.webp":"cfb226","mi-86-1-480.webp":"10718c","mi-86-1-800.webp":"0a3a6d","mi-86-1-t.webp":"96d3b7","mi-86-2-480.webp":"d3a725","mi-86-2-800.webp":"537ebb","mi-86-2-t.webp":"5f352a","mi-86-3-480.webp":"539fa7","mi-86-3-800.webp":"6b42ce","mi-86-3-t.webp":"fa941d","mi-88-0-480.webp":"60f242","mi-88-0-800.webp":"786e24","mi-88-0-t.webp":"139d85","mi-88-1-480.webp":"454953","mi-88-1-800.webp":"831f7f","mi-88-1-t.webp":"a27242","mi-88-2-480.webp":"23e389","mi-88-2-800.webp":"f6e9d8","mi-88-2-t.webp":"c958ed","mi-88-3-480.webp":"c6ac57","mi-88-3-800.webp":"72f3c6","mi-88-3-t.webp":"cc5bdd","mi-98-0-480.webp":"18ebde","mi-98-0-800.webp":"767bee","mi-98-0-t.webp":"8cddbf","mi-98-1-480.webp":"d504fb","mi-98-1-800.webp":"b72776","mi-98-1-t.webp":"87ea45","mi-98-2-480.webp":"160734","mi-98-2-800.webp":"9d1818","mi-98-2-t.webp":"71709c"}
};
/* build:end */

var PAGES = ["", "voprosy/", "kartochki/", "k2/", "k2/voprosy/", "k2/kartochki/"];
var PAGE_WAIT = 2500;            // мс ждём сеть, если есть копия страницы
var RELOAD_WAIT = 5000;          // то же, когда страницу обновили вручную: ждут именно новое
var FILE_WAIT = 8000;            // мс ждём файл новой версии, если есть прежняя
var FRESH = 10 * 60 * 1000;      // переход по ссылке — сразу из копии, если версию сайта сверяли не раньше (0 — выключить)
var PHOTO_MAX = 500;             // сколько фото хранить

// на этом же домене живёт patanV1 — трогаем только свои кэши
var MINE = "patanV2-";
var PAGE_CACHE = MINE + "pages", FILE_CACHE = MINE + "files", PHOTO_CACHE = MINE + "photos";
var ROOT = self.location.href.replace(/[^\/]*$/, "");
var SEEN = ROOT + "?seen";

function noop() {}
function after(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
function open(name, fn) { return caches.open(name).then(fn); }
function find(name, url) { return open(name, function (c) { return c.match(url); }); }

/* ---------- установка ---------- */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(cleanup().catch(noop).then(function () {
    return OFF ? self.registration.unregister() : self.clients.claim();
  }));
});
function cleanup() {
  return caches.keys().then(function (names) {
    return Promise.all(names.map(function (n) {
      if (n.indexOf(MINE) !== 0) return;
      if (OFF || [PAGE_CACHE, FILE_CACHE, PHOTO_CACHE].indexOf(n) === -1) return caches.delete(n);
      // прежние версии живут, пока не скачана новая: без сети старое лучше пустого; убираем только то, чего на сайте больше нет
      if (n === FILE_CACHE) return drop(n, function (path) { return !FILES[path]; });
      if (n === PHOTO_CACHE) return drop(n, function (path) { return !photoHash(path); });
    }));
  });
}
function drop(name, unwanted) {
  return open(name, function (c) {
    return c.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { if (unwanted(pathOf(k.url), k.url)) return c.delete(k); }));
    });
  });
}
function pathOf(url) { return url.slice(ROOT.length).replace(/[?#].*$/, ""); }
function photoHash(path) {
  var i = path.lastIndexOf("/") + 1, dir = PHOTOS[path.slice(0, i)];
  return dir && dir[path.slice(i)];
}

/* ---------- запросы ---------- */
if (!OFF) self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || r.url.indexOf(ROOT) !== 0 || r.headers.has("range")) return;
  var path = pathOf(r.url), v = /[?&]v=([0-9a-f]+)/.exec(r.url), answer;
  if (r.mode === "navigate") {
    path = path.replace(/^(.*\/)?index\.html$/, "$1");
    if (PAGES.indexOf(path) === -1) return;
    answer = page(e, path);
  } else if (v) answer = file(e, path, v[1]);
  else if (photoHash(path)) answer = photo(e, path, photoHash(path));
  else return;
  // любая неполадка в кэше — обычный запрос, как без него
  e.respondWith(answer.catch(function () { return fetch(r); }));
});

/* ---------- страницы ---------- */
// последняя версия сайта, которую отдала сеть, и когда это было
var seenNow = null;
function seen() {
  if (seenNow) return Promise.resolve(seenNow);
  return find(PAGE_CACHE, SEEN).then(function (r) { return r ? r.json() : {}; }).then(function (s) { return seenNow || s; });
}
function buildOf(res) { return res.headers.get("x-build"); }

function loadPage(e, url, path, mode) {
  var saved = null;
  var net = fetch(url, mode ? { cache: mode, mode: "same-origin" } : { cache: "no-cache", credentials: "same-origin" }).then(function (res) {
    if (res.redirected) return Response.redirect(res.url, 302);
    if (res.status >= 500) throw new Error(res.status);
    if (!res.ok) return res;
    return res.text().then(function (html) {
      var m = /data-build="([0-9a-f]+)"/.exec(html);
      var h = { "Content-Type": "text/html; charset=utf-8" };
      if (m) {
        h["x-build"] = m[1];
        // отмечаем версию до того, как страница начнёт просить фото: по ней photo() поймёт, что фото могли смениться
        if (!mode) seenNow = { build: m[1], time: Date.now() };
        saved = savePage(path, new Response(html, { headers: h }), !mode).catch(noop);
      }
      return new Response(html, { headers: h });
    });
  });
  e.waitUntil(net.then(function () { return saved; }).catch(noop));
  return net;
}
function savePage(path, res, checked) {
  return open(PAGE_CACHE, function (c) {
    return Promise.all([c.put(ROOT + path, res), checked && c.put(SEEN, new Response(JSON.stringify(seenNow)))]);
  });
}
function page(e, path) {
  var r = e.request;
  var net = loadPage(e, r.url, path);
  return Promise.all([find(PAGE_CACHE, ROOT + path), seen()]).catch(function () { return []; }).then(function (a) {
    var copy = a[0], s = a[1];
    if (!copy) return net;
    if (byLink(r) && s.build === buildOf(copy) && Date.now() - s.time < FRESH) return copy;
    var reload = r.isReloadNavigation || r.cache === "no-cache" || r.cache === "reload";
    return Promise.race([net, after(reload ? RELOAD_WAIT : PAGE_WAIT).then(function () { return copy; })])
      .catch(function () { return copy; });
  });
}
// переход по ссылке внутри сайта, а не обновление страницы. Safari их не различает — там о нажатии сообщает start.js
var clicked = {};
function byLink(r) {
  if (r.referrer.indexOf(ROOT) !== 0) return false;
  if (r.isReloadNavigation !== undefined) return !r.isReloadNavigation;
  var url = r.url.replace(/#.*/, ""), t = clicked[url];
  delete clicked[url];
  return Date.now() - t < 3000;
}

/* ---------- файлы и фото ---------- */
function put(name, path, hash, res) {
  var type = res.headers.get("Content-Type"), etag = res.headers.get("ETag");
  return res.arrayBuffer().then(function (buf) {
    return crypto.subtle.digest("SHA-256", buf).then(function (d) {
      var hex = Array.prototype.map.call(new Uint8Array(d), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
      // сервер отдал не ту версию (публикация ещё идёт) — под этим адресом её не запоминаем
      if (hex.indexOf(hash) !== 0) return;
      var url = ROOT + path + "?v=" + hash, h = { "Content-Type": type || "" };
      if (etag) h.ETag = etag;
      return open(name, function (c) { return c.put(url, new Response(buf, { headers: h })); }).then(function () {
        return drop(name, function (p, u) { return p === path && u !== url; });
      });
    });
  }).catch(function () {
    // место кончилось — освобождаем за счёт фото
    return trim(PHOTO_MAX / 2);
  });
}
function trim(max) {
  return open(PHOTO_CACHE, function (c) {
    return c.keys().then(function (keys) {
      return Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map(function (k) { return c.delete(k); }));
    });
  }).catch(noop);
}
// прежняя версия того же файла
function older(name, path) {
  return open(name, function (c) { return c.match(ROOT + path, { ignoreSearch: true }); }).catch(noop);
}
function download(e, name, path, hash, req) {
  var saved = null;
  var net = fetch(req).then(function (res) {
    if (res.status >= 500) throw new Error(res.status);
    if (res.ok) saved = put(name, path, hash, res.clone());
    return res;
  });
  e.waitUntil(net.then(function () { return saved; }).then(function () { return name === PHOTO_CACHE && trim(PHOTO_MAX); }).catch(noop));
  var old = function () { return older(name, path).then(function (r) { return r || net; }); };
  return Promise.race([net, after(FILE_WAIT).then(old)]).catch(old);
}
function file(e, path, v) {
  return find(FILE_CACHE, ROOT + path + "?v=" + v).then(function (hit) {
    return hit || download(e, FILE_CACHE, path, v, e.request);
  });
}
// GitHub разрешает 10 минут не перепроверять фото, и после обновления страницы Chrome берёт его из памяти в обход sw.js — запрещаем
function unfresh(res) {
  if (!res.ok || !res.body) return res;
  return new Response(res.body, { headers: { "Content-Type": res.headers.get("Content-Type") || "", "Cache-Control": "no-cache" } });
}
function photo(e, path, hash) {
  return Promise.all([find(PHOTO_CACHE, ROOT + path + "?v=" + hash), seen()]).then(function (a) {
    var hit = a[0], s = a[1];
    // адрес фото при замене не меняется: в обход кэша браузера, чтобы не взять прежнее
    if (!hit) return download(e, PHOTO_CACHE, path, hash, new Request(e.request, { cache: "no-cache" })).then(unfresh);
    if (!s.build || s.build === VERSION) return hit;
    // сайт уже обновили, а этот sw.js ещё прежний — спрашиваем сервер, то ли это фото
    var tag = hit.headers.get("ETag");
    var net = fetch(e.request.url, { headers: tag ? { "If-None-Match": tag } : {}, cache: "no-cache" })
      .then(function (res) { return res.ok ? unfresh(res) : hit; });
    return Promise.race([net, after(PAGE_WAIT).then(function () { return hit; })]).catch(function () { return hit; });
  });
}

/* ---------- запас на случай, если сети не будет: шлёт start.js, когда страница загрузилась ---------- */
self.addEventListener("message", function (e) {
  var m = e.data || {};
  if (OFF) return;
  if (m.click) clicked[m.click] = Date.now();
  if (m.warm) e.waitUntil(warm(e, m).catch(noop));
});
var warming = null;
function warm(e, m) {
  if (warming) return warming;
  // экономия трафика: только то, что браузер уже скачал сам
  var mode = m.save ? "only-if-cached" : "default";
  function get(name, path, hash, cache) {
    var url = ROOT + path;
    return find(name, url + "?v=" + hash).then(function (hit) {
      if (hit) return;
      return fetch(name === FILE_CACHE ? url + "?v=" + hash : url, { cache: cache, mode: "same-origin", priority: "low" })
        .then(function (res) { return res.ok ? put(name, path, hash, res) : null; });
    });
  }
  var jobs = [];
  (m.photos || []).forEach(function (p) {
    if (photoHash(p)) jobs.push(function () { return get(PHOTO_CACHE, p, photoHash(p), "only-if-cached"); });
  });
  var pages = PAGES.map(function (p) {
    return function () {
      return find(PAGE_CACHE, ROOT + p).then(function (c) {
        if (!c || buildOf(c) !== VERSION) return loadPage(e, ROOT + p, p, m.save && mode);
      });
    };
  });
  // сначала — раздел, который открыт
  var files = Object.keys(FILES).sort(function (a, b) { return far(a) - far(b); }).map(function (p) {
    return function () { return get(FILE_CACHE, p, FILES[p], mode); };
  });
  function far(p) { return p.indexOf("assets/") === 0 ? 0 : (p.indexOf("k2/") === 0) === !!m.k2 ? 1 : 2; }
  jobs = pages.concat(files, jobs);
  warming = seen().then(function (s) {
    // этот sw.js устарел — запас сделает новый
    if (s.build && s.build !== VERSION) return;
    return jobs.reduce(function (p, job) { return p.then(job).catch(noop); }, Promise.resolve());
  }).then(function () { warming = null; }, function () { warming = null; });
  return warming;
}
