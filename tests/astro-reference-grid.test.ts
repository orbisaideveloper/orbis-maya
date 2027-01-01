// Independent synthetic Swiss Ephemeris 2.10-series C library (SE_SIDM_LAHIRI, explicit Moshier,
// mean lunar nodes, geocentric, whole-sign houses) comparison captured 2027-01-01.
// Source sdist pyswisseph==2.10.3.2 SHA256 c54c305e83dbd5d2b71e58d8a69d8ee41de24c4d3328ce09e2af860a3537624d.
// This test is a strict 15-arcsecond *finite fixture regression*, not universal equivalence.
// Dasha arithmetic is independently tested using the exact same reference lunar longitude.
// Actual app moon longitude can differ, so date agreement is separately reported and not certified.
import {expect,it} from 'vitest'
import {calculateChart} from '../src/astro/calculate'
import {getNakshatra,vimshottariTimeline} from '../src/astro/periods'
const fixtures = [
  {
    "utc": "2000-01-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 256.0060163311179,
      "Moon": 193.44021285564102,
      "Mercury": 247.25860775168218,
      "Venus": 217.1082223900733,
      "Mars": 303.7222799572447,
      "Jupiter": 1.3798689120233865,
      "Saturn": 16.552636006529138,
      "Rahu": 101.21391935831836,
      "Ketu": 281.2139193583184
    },
    "ascendant": 166.98831899671708,
    "nakshatraIndex": 14,
    "pada": 3,
    "firstLord": "Rahu",
    "firstEnd": "2008-11-08T13:10:37.362210+00:00"
  },
  {
    "utc": "1986-06-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 46.55554370666241,
      "Moon": 333.8776539343722,
      "Mercury": 57.247741685772915,
      "Venus": 78.81379016214133,
      "Mars": 269.0554069018045,
      "Jupiter": 326.51440768680493,
      "Saturn": 222.45247560579114,
      "Rahu": 4.160316266277528,
      "Ketu": 184.16031626627753
    },
    "ascendant": 313.8263644727003,
    "nakshatraIndex": 25,
    "pada": 1,
    "firstLord": "Saturn",
    "firstEnd": "2004-08-21T10:35:31.185935+00:00"
  },
  {
    "utc": "2020-01-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 255.87763428455835,
      "Moon": 322.0061223590643,
      "Mercury": 250.25145098973334,
      "Venus": 290.2776396101161,
      "Mars": 214.25272989622104,
      "Jupiter": 252.53846162658257,
      "Saturn": 267.26306990742836,
      "Rahu": 74.10734616156684,
      "Ketu": 254.10734616156685
    },
    "ascendant": 166.87330834304484,
    "nakshatraIndex": 24,
    "pada": 1,
    "firstLord": "Jupiter",
    "firstEnd": "2033-08-04T17:11:51.649911+00:00"
  },
  {
    "utc": "2024-02-29T12:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 316.19424653654477,
      "Moon": 190.23893496781758,
      "Mercury": 317.18681487702395,
      "Venus": 291.6807418632856,
      "Mars": 288.3366330283408,
      "Jupiter": 17.03577271399842,
      "Saturn": 315.6587553117242,
      "Rahu": 353.5330258088876,
      "Ketu": 173.5330258088876
    },
    "ascendant": 46.215572038976546,
    "nakshatraIndex": 14,
    "pada": 2,
    "firstLord": "Rahu",
    "firstEnd": "2037-05-04T13:25:10.910459+00:00"
  },
  {
    "utc": "2026-12-31T23:59:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 256.08244366718594,
      "Moon": 180.36805156304533,
      "Mercury": 255.66369023715947,
      "Venus": 209.25226469492645,
      "Mars": 135.63372143677427,
      "Jupiter": 122.20508258832066,
      "Saturn": 344.094828876234,
      "Rahu": 298.6068687832086,
      "Ketu": 118.6068687832086
    },
    "ascendant": 166.83190990428315,
    "nakshatraIndex": 13,
    "pada": 3,
    "firstLord": "Mars",
    "firstEnd": "2030-04-22T19:09:17.396872+00:00"
  },
  {
    "utc": "1900-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 289.24184849403815,
      "Moon": 302.5942522286405,
      "Mercury": 282.9476245022107,
      "Venus": 322.1998695673616,
      "Mars": 285.535976434445,
      "Jupiter": 224.05361618733644,
      "Saturn": 248.63246196934065,
      "Rahu": 235.05317853482586,
      "Ketu": 55.05317853482586
    },
    "ascendant": 200.7321443800381,
    "nakshatraIndex": 22,
    "pada": 3,
    "firstLord": "Mars",
    "firstEnd": "1902-03-23T21:51:43.581463+00:00"
  },
  {
    "utc": "1900-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 31.484258459800156,
      "Moon": 218.7930411613397,
      "Mercury": 15.046678326159673,
      "Venus": 75.85613284632062,
      "Mars": 5.946892126908336,
      "Jupiter": 225.09888964747793,
      "Saturn": 251.81568507346657,
      "Rahu": 229.58063924961905,
      "Ketu": 49.580639249619026
    },
    "ascendant": 128.5606585322248,
    "nakshatraIndex": 16,
    "pada": 2,
    "firstLord": "Saturn",
    "firstEnd": "1911-08-04T08:17:12.051843+00:00"
  },
  {
    "utc": "1900-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 135.15245971246975,
      "Moon": 204.80392202838925,
      "Mercury": 122.82259498872239,
      "Venus": 90.40768696819747,
      "Mars": 81.44143785466265,
      "Jupiter": 220.19412666124268,
      "Saturn": 245.96226760150782,
      "Rahu": 223.8436914401065,
      "Ketu": 43.84369144010651
    },
    "ascendant": 93.48824818695292,
    "nakshatraIndex": 15,
    "pada": 2,
    "firstLord": "Jupiter",
    "firstEnd": "1910-11-25T23:20:00.236284+00:00"
  },
  {
    "utc": "1900-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.76153215953101,
      "Moon": 201.14788886519943,
      "Mercury": 214.63618604537723,
      "Venus": 177.9248211774005,
      "Mars": 126.51057401636838,
      "Jupiter": 234.21311771610868,
      "Saturn": 250.56795910038684,
      "Rahu": 219.52652736798024,
      "Ketu": 39.526527367980236
    },
    "ascendant": 248.057223289226,
    "nakshatraIndex": 15,
    "pada": 1,
    "firstLord": "Jupiter",
    "firstEnd": "1915-07-06T21:06:38.817099+00:00"
  },
  {
    "utc": "1920-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 288.0953256258565,
      "Moon": 62.45430199493812,
      "Mercury": 284.6409049556776,
      "Venus": 250.28300643539166,
      "Mars": 187.26564174188766,
      "Jupiter": 110.70142065051833,
      "Saturn": 137.57162182510388,
      "Rahu": 207.99888181451078,
      "Ketu": 27.99888181451081
    },
    "ascendant": 199.6117360928757,
    "nakshatraIndex": 4,
    "pada": 3,
    "firstLord": "Mars",
    "firstEnd": "1922-04-18T17:56:02.666384+00:00"
  },
  {
    "utc": "1920-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 31.35911207233088,
      "Moon": 350.5549999363791,
      "Mercury": 18.977565843407675,
      "Venus": 17.961272693149613,
      "Mars": 180.36508412440665,
      "Jupiter": 107.85565472312709,
      "Saturn": 132.12576705368,
      "Rahu": 202.47335253345386,
      "Ketu": 22.473352533453863
    },
    "ascendant": 128.42057955799538,
    "nakshatraIndex": 26,
    "pada": 2,
    "firstLord": "Mercury",
    "firstEnd": "1932-05-30T17:57:35.859848+00:00"
  },
  {
    "utc": "1920-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 135.02948429327316,
      "Moon": 338.71805428174446,
      "Mercury": 126.78204751542064,
      "Venus": 151.12221103511186,
      "Mars": 214.5205056119531,
      "Jupiter": 128.18362620076323,
      "Saturn": 141.32285488898845,
      "Rahu": 196.73640693119336,
      "Ketu": 16.736406931193358
    },
    "ascendant": 93.4020740299934,
    "nakshatraIndex": 25,
    "pada": 2,
    "firstLord": "Saturn",
    "firstEnd": "1931-12-29T15:14:20.532749+00:00"
  },
  {
    "utc": "1920-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.63417175891144,
      "Moon": 330.36345976946825,
      "Mercury": 205.28168331611244,
      "Venus": 251.23253604932003,
      "Mars": 272.21930156184504,
      "Jupiter": 143.25994243364985,
      "Saturn": 150.30969085424348,
      "Rahu": 192.41924452802579,
      "Ketu": 12.419244528025786
    },
    "ascendant": 247.93133663751934,
    "nakshatraIndex": 24,
    "pada": 4,
    "firstLord": "Jupiter",
    "firstEnd": "1924-06-14T16:40:38.374835+00:00"
  },
  {
    "utc": "1940-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.95547523397465,
      "Moon": 202.7664588173221,
      "Mercury": 288.10710519914414,
      "Venus": 323.3795911041455,
      "Mars": 356.0433123744962,
      "Jupiter": 342.9297502070458,
      "Saturn": 2.499064109988662,
      "Rahu": 180.89174651221435,
      "Ketu": 0.891746512214354
    },
    "ascendant": 199.4875056722832,
    "nakshatraIndex": 15,
    "pada": 1,
    "firstLord": "Jupiter",
    "firstEnd": "1952-10-06T11:03:59.071771+00:00"
  },
  {
    "utc": "1940-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 31.24404048677293,
      "Moon": 126.50929896244928,
      "Mercury": 23.424720786995955,
      "Venus": 72.94094285226981,
      "Mars": 65.45814193564644,
      "Jupiter": 6.731934283337982,
      "Saturn": 13.946190186111217,
      "Rahu": 175.36621928048328,
      "Ketu": 355.3662192804833
    },
    "ascendant": 128.28065337268464,
    "nakshatraIndex": 9,
    "pada": 2,
    "firstLord": "Ketu",
    "firstEnd": "1943-12-14T19:43:47.207871+00:00"
  },
  {
    "utc": "1940-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 134.9103179912315,
      "Moon": 112.10108499455714,
      "Mercury": 131.04137368288607,
      "Venus": 89.13484980180701,
      "Mars": 134.5210831742826,
      "Jupiter": 22.62301726190322,
      "Saturn": 21.73699078940096,
      "Rahu": 169.6292757946388,
      "Ketu": 349.62927579463883
    },
    "ascendant": 93.3156528476675,
    "nakshatraIndex": 8,
    "pada": 2,
    "firstLord": "Mercury",
    "firstEnd": "1950-09-27T00:09:30.224099+00:00"
  },
  {
    "utc": "1940-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.50163856489354,
      "Moon": 104.32612123017036,
      "Mercury": 199.01800899764544,
      "Venus": 180.21514021136602,
      "Mars": 187.15227229169028,
      "Jupiter": 15.251947864401506,
      "Saturn": 16.926970931277236,
      "Rahu": 165.31211497710416,
      "Ketu": 345.31211497710416
    },
    "ascendant": 247.8048800584404,
    "nakshatraIndex": 7,
    "pada": 4,
    "firstLord": "Saturn",
    "firstEnd": "1944-03-23T05:01:25.250155+00:00"
  },
  {
    "utc": "1960-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.83641371361216,
      "Moon": 336.34361867877465,
      "Mercury": 291.66890281357223,
      "Venus": 252.559896046021,
      "Mars": 259.9432011262643,
      "Jupiter": 241.82033133765984,
      "Saturn": 259.7242157770575,
      "Rahu": 153.7847484469646,
      "Ketu": 333.7847484469646
    },
    "ascendant": 199.36334881246458,
    "nakshatraIndex": 25,
    "pada": 1,
    "firstLord": "Saturn",
    "firstEnd": "1974-10-17T22:52:12.335348+00:00"
  },
  {
    "utc": "1960-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 31.118600888005417,
      "Moon": 267.43654603840565,
      "Mercury": 28.250123424979133,
      "Venus": 20.74995560886267,
      "Mars": 339.71765762937827,
      "Jupiter": 249.34846373956833,
      "Saturn": 264.87607112433494,
      "Rahu": 148.25922321187218,
      "Ketu": 328.25922321187215
    },
    "ascendant": 128.1408410244975,
    "nakshatraIndex": 20,
    "pada": 1,
    "firstLord": "Sun",
    "firstEnd": "1966-01-09T05:33:24.632285+00:00"
  },
  {
    "utc": "1960-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 134.78961696392793,
      "Moon": 247.65816473383293,
      "Mercury": 135.32132609703285,
      "Venus": 153.88601848297452,
      "Mars": 55.20910839282571,
      "Jupiter": 240.65371139817185,
      "Saturn": 258.70525439128505,
      "Rahu": 142.52228180896094,
      "Ketu": 322.52228180896094
    },
    "ascendant": 93.22875904262806,
    "nakshatraIndex": 18,
    "pada": 3,
    "firstLord": "Ketu",
    "firstEnd": "1963-08-24T18:43:37.812687+00:00"
  },
  {
    "utc": "1960-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.37195506329383,
      "Moon": 242.95607407730645,
      "Mercury": 196.1738479298595,
      "Venus": 253.49496225019462,
      "Mars": 85.34444271575423,
      "Jupiter": 251.6253505814829,
      "Saturn": 261.8471412629383,
      "Rahu": 138.20512256494038,
      "Ketu": 318.2051225649404
    },
    "ascendant": 247.6773029767257,
    "nakshatraIndex": 18,
    "pada": 1,
    "firstLord": "Ketu",
    "firstEnd": "1966-05-03T21:41:13.266447+00:00"
  },
  {
    "utc": "1980-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.69727707701395,
      "Moon": 106.59905441876597,
      "Mercury": 295.2301643738444,
      "Venus": 325.66450725671586,
      "Mars": 140.15159956047884,
      "Jupiter": 134.62592908342597,
      "Saturn": 152.88325686598887,
      "Rahu": 126.6778856710552,
      "Ketu": 306.6778856710552
    },
    "ascendant": 199.24164425630494,
    "nakshatraIndex": 7,
    "pada": 4,
    "firstLord": "Saturn",
    "firstEnd": "1980-03-07T04:34:54.390950+00:00"
  },
  {
    "utc": "1980-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 30.99391870130175,
      "Moon": 41.48802164019883,
      "Mercury": 33.271487726313744,
      "Venus": 67.31811103122489,
      "Mars": 129.9149585184106,
      "Jupiter": 127.20006466772492,
      "Saturn": 146.65849336042376,
      "Rahu": 121.1523625276339,
      "Ketu": 301.1523625276339
    },
    "ascendant": 128.0022748552975,
    "nakshatraIndex": 3,
    "pada": 1,
    "firstLord": "Moon",
    "firstEnd": "1989-04-03T03:30:06.215446+00:00"
  },
  {
    "utc": "1980-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 134.66499353100474,
      "Moon": 28.726964926244698,
      "Mercury": 139.4624127425482,
      "Venus": 89.00170184392084,
      "Mars": 187.90536418921116,
      "Jupiter": 144.3899157409173,
      "Saturn": 153.85290267115008,
      "Rahu": 115.41542329442089,
      "Ketu": 295.41542329442086
    },
    "ascendant": 93.14177051997304,
    "nakshatraIndex": 2,
    "pada": 1,
    "firstLord": "Sun",
    "firstEnd": "1985-09-27T09:29:29.239593+00:00"
  },
  {
    "utc": "1980-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.24789887687317,
      "Moon": 17.21749041564573,
      "Mercury": 195.8407106016476,
      "Venus": 182.64166349972103,
      "Mars": 245.60333073775325,
      "Jupiter": 160.8839856848622,
      "Saturn": 163.29809475601,
      "Rahu": 111.09826568175963,
      "Ketu": 291.09826568175964
    },
    "ascendant": 247.5480185596021,
    "nakshatraIndex": 1,
    "pada": 2,
    "firstLord": "Venus",
    "firstEnd": "1995-01-23T23:12:06.688827+00:00"
  },
  {
    "utc": "2000-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.5643463539142,
      "Moon": 237.70229042726993,
      "Mercury": 298.6926947666036,
      "Venus": 254.95525953515715,
      "Mars": 327.68795144942715,
      "Jupiter": 4.092573949209668,
      "Saturn": 16.798949034237054,
      "Rahu": 99.57116701704062,
      "Ketu": 279.57116701704064
    },
    "ascendant": 199.11653204892806,
    "nakshatraIndex": 17,
    "pada": 4,
    "firstLord": "Mercury",
    "firstEnd": "2003-01-06T00:41:44.505792+00:00"
  },
  {
    "utc": "2000-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 30.87403902383372,
      "Moon": 175.63954525881755,
      "Mercury": 38.22953656088006,
      "Venus": 23.55671098917087,
      "Mars": 44.14436001842844,
      "Jupiter": 25.70685076547893,
      "Saturn": 27.15429272145515,
      "Rahu": 94.04564588777257,
      "Ketu": 274.0456458877726
    },
    "ascendant": 127.86212339467893,
    "nakshatraIndex": 13,
    "pada": 1,
    "firstLord": "Mars",
    "firstEnd": "2006-02-27T18:58:00.433678+00:00"
  },
  {
    "utc": "2000-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 134.54619622861355,
      "Moon": 162.7209727744156,
      "Mercury": 143.38366846918683,
      "Venus": 156.60630221561163,
      "Mars": 115.69493903905769,
      "Jupiter": 46.01303994599487,
      "Saturn": 36.988096076998445,
      "Rahu": 88.3087087457445,
      "Ketu": 268.3087087457445
    },
    "ascendant": 93.05478507291079,
    "nakshatraIndex": 12,
    "pada": 1,
    "firstLord": "Moon",
    "firstEnd": "2008-08-16T15:42:52.180577+00:00"
  },
  {
    "utc": "2000-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 215.11077847125975,
      "Moon": 155.23248062014818,
      "Mercury": 197.0582114770547,
      "Venus": 255.59632240250193,
      "Mars": 166.51207102357512,
      "Jupiter": 43.24923415352869,
      "Saturn": 33.505919707146134,
      "Rahu": 83.99155270677987,
      "Ketu": 263.9915527067799
    },
    "ascendant": 247.41932453872397,
    "nakshatraIndex": 11,
    "pada": 3,
    "firstLord": "Sun",
    "firstEnd": "2003-01-13T14:25:01.311725+00:00"
  },
  {
    "utc": "2020-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.43948170148883,
      "Moon": 5.635726796507814,
      "Mercury": 301.8499050995373,
      "Venus": 327.78351424574333,
      "Mars": 235.26098807356288,
      "Jupiter": 259.53594937268684,
      "Saturn": 270.910370246007,
      "Rahu": 72.46459441948659,
      "Ketu": 252.4645944194866
    },
    "ascendant": 198.99021621923626,
    "nakshatraIndex": 0,
    "pada": 2,
    "firstLord": "Ketu",
    "firstEnd": "2024-02-16T01:32:23.724426+00:00"
  },
  {
    "utc": "2020-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 30.752601677464032,
      "Moon": 308.43607150884446,
      "Mercury": 42.81561253986211,
      "Venus": 57.62518789389089,
      "Mars": 307.2920592286904,
      "Jupiter": 273.10304124998527,
      "Saturn": 277.80656442017215,
      "Rahu": 66.9390753056144,
      "Ketu": 246.93907530561438
    },
    "ascendant": 127.72045042090136,
    "nakshatraIndex": 23,
    "pada": 1,
    "firstLord": "Rahu",
    "firstEnd": "2035-12-25T07:11:10.165862+00:00"
  },
  {
    "utc": "2020-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 134.42644891107733,
      "Moon": 295.0043731412395,
      "Mercury": 147.0334035267309,
      "Venus": 89.65399720344914,
      "Mars": 3.3672724081701584,
      "Jupiter": 263.5148613750548,
      "Saturn": 271.8508333206634,
      "Rahu": 61.202140256167034,
      "Ketu": 241.20214025616704
    },
    "ascendant": 92.96579047071211,
    "nakshatraIndex": 22,
    "pada": 1,
    "firstLord": "Mars",
    "firstEnd": "2026-10-15T20:22:26.932960+00:00"
  },
  {
    "utc": "2020-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 214.9857146955426,
      "Moon": 290.96826830035764,
      "Mercury": 199.1882580101629,
      "Venus": 185.1668940635704,
      "Mars": 351.41114476782303,
      "Jupiter": 270.12043548806014,
      "Saturn": 273.4073275641144,
      "Rahu": 56.88498579188408,
      "Ketu": 236.88498579188408
    },
    "ascendant": 247.2886329840486,
    "nakshatraIndex": 21,
    "pada": 4,
    "firstLord": "Moon",
    "firstEnd": "2022-08-30T21:06:12.213475+00:00"
  },
  {
    "utc": "2026-02-01T00:00:00.000Z",
    "latitude": 0,
    "longitude": 0,
    "bodyLongitudes": {
      "Sun": 287.901184854924,
      "Moon": 95.68720939160943,
      "Mercury": 295.25025945842077,
      "Venus": 293.95404497053033,
      "Mars": 282.50427014143696,
      "Jupiter": 83.13709720540429,
      "Saturn": 334.4172069088166,
      "Rahu": 316.30615510513087,
      "Ketu": 136.30615510513087
    },
    "ascendant": 199.45192502685654,
    "nakshatraIndex": 7,
    "pada": 1,
    "firstLord": "Saturn",
    "firstEnd": "2041-09-24T14:26:22.287268+00:00"
  },
  {
    "utc": "2026-05-15T06:30:00.000Z",
    "latitude": 22.57,
    "longitude": 88.36,
    "bodyLongitudes": {
      "Sun": 30.226482237147625,
      "Moon": 8.223516366011783,
      "Mercury": 31.04286086256129,
      "Venus": 61.25438139181127,
      "Mars": 3.009252018681275,
      "Jupiter": 86.86800929100772,
      "Saturn": 346.45413649127704,
      "Rahu": 310.8336285818653,
      "Ketu": 130.8336285818653
    },
    "ascendant": 127.23353413245067,
    "nakshatraIndex": 0,
    "pada": 3,
    "firstLord": "Ketu",
    "firstEnd": "2029-01-19T02:38:38.962172+00:00"
  },
  {
    "utc": "2026-08-31T12:45:00.000Z",
    "latitude": -45,
    "longitude": -120,
    "bodyLongitudes": {
      "Sun": 133.9078659511122,
      "Moon": 354.8164092661469,
      "Mercury": 137.58415053947672,
      "Venus": 178.5642530653675,
      "Mars": 78.86401777260411,
      "Jupiter": 109.36905591435021,
      "Saturn": 349.4747926826289,
      "Rahu": 305.09669416025275,
      "Ketu": 125.09669416025275
    },
    "ascendant": 92.33394885988363,
    "nakshatraIndex": 26,
    "pada": 3,
    "firstLord": "Mercury",
    "firstEnd": "2033-04-10T11:55:45.751871+00:00"
  },
  {
    "utc": "2026-11-20T23:59:00.000Z",
    "latitude": 60,
    "longitude": 170,
    "bodyLongitudes": {
      "Sun": 214.4440527713212,
      "Moon": 345.89271094581636,
      "Mercury": 194.96000115226516,
      "Venus": 179.5690605884855,
      "Mars": 123.71237464947124,
      "Jupiter": 122.01253067489054,
      "Saturn": 344.05340145547063,
      "Rahu": 300.7795401685021,
      "Ketu": 120.77954016850208
    },
    "ascendant": 246.78237393648322,
    "nakshatraIndex": 25,
    "pada": 4,
    "firstLord": "Saturn",
    "firstEnd": "2027-12-28T19:53:23.705235+00:00"
  }
]
const deltaArcsec=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180)*3600
it.each(fixtures)('independent reference fixture $utc ($latitude, $longitude)',f=>{
 const chart=calculateChart(f.utc.slice(0,10),f.utc.slice(11,16),{label:'UTC synthetic',latitude:f.latitude,longitude:f.longitude,timezone:'UTC'})
 expect(deltaArcsec(chart.ascendant,f.ascendant)).toBeLessThan(15)
 expect(chart.planets).toHaveLength(9)
 for (const p of chart.planets)expect(deltaArcsec(p.longitude,f.bodyLongitudes[p.id as keyof typeof f.bodyLongitudes]),p.id).toBeLessThan(15)
 const moon=chart.planets.find(p=>p.id==='Moon')!,nak=getNakshatra(moon.longitude)
 expect(nak.index).toBe(f.nakshatraIndex);expect(nak.pada).toBe(f.pada)
 expect(vimshottariTimeline(chart.utc,moon.longitude)[0].lord).toBe(f.firstLord)
 const reference=vimshottariTimeline(chart.utc,f.bodyLongitudes.Moon)[0]
 expect(reference.lord).toBe(f.firstLord)
 // Independent epoch arithmetic, same angular balance & 365.25-day year; allow 1 ms for rounding.
 expect(Math.abs(reference.endMs-Date.parse(f.firstEnd))).toBeLessThanOrEqual(1)
})
