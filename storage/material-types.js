// ===== TYPES 01. SHARED FILE TYPE RULES — START =====
export const IMAGE_MIMES={"png":"image/png","jpg":"image/jpeg","jpeg":"image/jpeg","webp":"image/webp","gif":"image/gif","bmp":"image/bmp","avif":"image/avif"};
export const FILE_MIMES={pdf:"application/pdf",word:"application/vnd.openxmlformats-officedocument.wordprocessingml.document",ppt:"application/vnd.openxmlformats-officedocument.presentationml.presentation",text:"text/plain"};
export const BINARY_KINDS=["pdf","image","word","ppt","text"];
export const OPEN_KINDS=[...BINARY_KINDS,"video"];
export const imageMime=mime=>Object.values(IMAGE_MIMES).includes(mime);
export const materialMime=(kind,mime)=>kind==="image"?imageMime(mime):FILE_MIMES[kind]===mime;
export function identifyFile(file){
  const ext=file.name.split(".").pop().toLowerCase();
  if(ext==="docx")return {kind:"word",mime:FILE_MIMES.word};
  if(ext==="pptx")return {kind:"ppt",mime:FILE_MIMES.ppt};
  if(ext==="txt")return {kind:"text",mime:FILE_MIMES.text};
  if(file.type==="application/pdf"||ext==="pdf")return {kind:"pdf",mime:FILE_MIMES.pdf};
  if(imageMime(file.type)||IMAGE_MIMES[ext])return {kind:"image",mime:imageMime(file.type)?file.type:IMAGE_MIMES[ext]};
  return null;
}
export const TYPE_LABELS={pdf:"PDF",image:"Image",word:"Word",ppt:"PowerPoint",text:"Text",video:"Video",link:"Link"};
// ===== TYPES 01. SHARED FILE TYPE RULES — END =====
