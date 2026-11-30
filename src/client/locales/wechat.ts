/** WeChat article formatting and image-message publishing labels. */

/** English WeChat edition copy. */
export const wechatEn = {
  editorialInsertImage: 'Insert image',
  editorialLibraryImageType: 'Upload an image or choose one from the library.',
  editorialArticleImageType: 'Upload a PNG or JPEG, or select an image from the library.',
  editorialArticleImageLimit: 'The attachment limit has been reached. Choose an attached image or remove one first.',
  editorialArticleImageInsertFailed: 'The image could not be inserted here. Put the cursor in a text paragraph and try again.',
  editorialWechatKind: 'WeChat content type',
  editorialWechatArticle: 'Article',
  editorialWechatImage: 'Image message',
  editorialWechatAuthor: 'Author',
  editorialWechatSource: 'Original link',
  editorialWechatImageGuide: 'Select 1–20 images in order. In the official creator center, choose Image message and add the caption and files.',
  editorialWechatImageOpen: 'Open WeChat creator center',
  editorialWechatMarkers: 'Use ==text==, ++text++, %%text%%, &&text&&, !!text!!, @@text@@, or ^^text^^ for color and underline in Markdown.',
  manualImageMessageMedia: 'Select 1–20 images for this image message and save the version before reviewing again.',
} as const

/** Chinese WeChat edition copy. */
export const wechatZh = {
  editorialInsertImage: '插入图片',
  editorialLibraryImageType: '上传图片，或从内容库选择',
  editorialArticleImageType: '上传 PNG 或 JPEG，也可以从内容库选择图片',
  editorialArticleImageLimit: '已达到素材上限。请选择已附加的图片，或先移除不用的素材',
  editorialArticleImageInsertFailed: '当前位置无法插入图片，请将光标移到正文段落后重试',
  editorialWechatKind: '公众号内容类型',
  editorialWechatArticle: '图文文章',
  editorialWechatImage: '图片消息',
  editorialWechatAuthor: '作者',
  editorialWechatSource: '原文链接',
  editorialWechatImageGuide: '按顺序选 1–20 张图片。登录公众号后台后，选择「图片消息」，粘贴配文并上传图片。',
  editorialWechatImageOpen: '打开公众号后台',
  editorialWechatMarkers: 'Markdown 支持 ==黄色高亮==、++下划线++、%%粉色高亮%%、&&绿色高亮&&、!!红色强调!!、@@蓝色强调@@、^^橙色强调^^。',
  manualImageMessageMedia: '图片消息需要 1–20 张图片，请选好素材并保存后重新审核',
} satisfies Record<keyof typeof wechatEn, string>
