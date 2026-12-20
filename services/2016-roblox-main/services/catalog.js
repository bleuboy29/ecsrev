import request, { getBaseUrl } from "../lib/request"
import { getFullUrl } from "../lib/request";
import getFlag from "../lib/getFlag";

export const itemNameToEncodedName = (str) => {
  if (typeof str !== 'string') {
    str = '';
  }
  // https://stackoverflow.com/questions/987105/asp-net-mvc-routing-vs-reserved-filenames-in-windows
  var seoName = str.replace(/'/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^(COM\d|LPT\d|AUX|PRT|NUL|CON|BIN)$/i, "") || "unnamed";
  return seoName;
}

const itemPageLate2016Enabled = getFlag('itemPageLate2016Enabled', false);
const csrEnabled = getFlag('clientSideRenderingEnabled', false);

export const getItemUrl = ({ assetId, name }) => {
  return `/catalog/${assetId}/${itemNameToEncodedName(name)}`;
}

export const searchCatalog = ({ category, subCategory, query, limit, cursor, sort, creatorType, creatorId }) => {
  const params = new URLSearchParams({ op: 'search', category: category || '', subcategory: subCategory || '', keyword: query || '', limit: String(limit || 28), sortType: String(sort || 0) });
  if (cursor) params.set('cursor', cursor);
  return fetch('/api/catalog-items?' + params.toString()).then(r => {
    if (!r.ok) throw new Error('Catalog error ' + r.status);
    return r.json();
  });
}

/**
 * Only use this on server-side requests.
 * @param {number} assetId 
 */
export const getProductInfoLegacy = async (assetId) => {
  return request('GET', getFullUrl('api', '/marketplace/productinfo?assetId=' + assetId)).then(d => d.data);
}

export const getItemDetails = async (assetIdArray) => {
  if (assetIdArray.length === 0) return {data:{data: []}}
  const r = await fetch('/api/catalog-items?op=details', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids: assetIdArray }),
  });
  if (!r.ok) throw new Error('Catalog error ' + r.status);
  const d = await r.json();
  return { data: { data: d.data } };
}

export const getRecommendations = ({ assetId, assetTypeId, limit }) => {
  return request('GET', getFullUrl('catalog', '/v1/recommendations/asset/' + assetTypeId + '?contextAssetId=' + assetId + '&numItems=' + limit)).then(d => d.data);
}

export const getComments = async ({ assetId, offset }) => {
  return request('GET', getBaseUrl() + 'comments/get-json?assetId=' + assetId + '&startIndex=' + offset + '&thumbnailWidth=100&thumbnailHeight=100&thumbnailFormat=PNG&cachebuster=' + Math.random()).then(d => d.data);
}

export const createComment = async ({ assetId, comment }) => {
  let result = await request('POST', getBaseUrl() + 'comments/post', {
    text: comment,
    assetId: assetId,
  });
  if (typeof result.data.ErrorCode === 'string') {
    throw new Error(result.data.ErrorCode);
  }
  return result.data;
}

export const addOrRemoveFromCollections = ({ assetId, addToProfile }) => {
  return request('POST', getBaseUrl() + 'asset/toggle-profile', {
    assetId,
    addToProfile,
  })
}

export const deleteFromInventory = ({ assetId }) => {
  return request ('POST', getBaseUrl() + "apisite/inventory/v1/delete-from-inventory", {
    assetId: assetId
  })
}

export const getIsFavorited = async ({assetId, userId}) => {
  return await request('GET', getFullUrl('catalog', '/v1/favorites/users/'+userId+'/assets/'+assetId+'/favorite')).then(d => d.data);
}

export const createFavorite = async ({assetId, userId}) => {
  return await request('POST', getFullUrl('catalog', '/v1/favorites/users/'+userId+'/assets/'+assetId+'/favorite'));
}

export const deleteFavorite = async ({assetId, userId}) => {
  return await request('DELETE', getFullUrl('catalog', '/v1/favorites/users/'+userId+'/assets/'+assetId+'/favorite'));
}
