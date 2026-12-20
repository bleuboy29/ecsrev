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

// --- Items stored in our own database (Supabase table catalog_items) ---
const dbUrl = (path) => {
  if (typeof window !== 'undefined') return path;
  const base = process.env.NEXT_PUBLIC_BASE_URL || (process.env.VERCEL_URL ? 'https://' + process.env.VERCEL_URL : 'http://localhost:3000');
  return base + path;
}
const dbJson = async (path, options) => {
  try {
    const r = await fetch(dbUrl(path), options);
    if (!r.ok) return null;
    return await r.json();
  } catch (e) {
    return null;
  }
}

export const getItemUrl = ({ assetId, name }) => {
  return `/catalog/${assetId}/${itemNameToEncodedName(name)}`;
}

export const searchCatalog = async ({ category, subCategory, query, limit, cursor, sort, creatorType, creatorId }) => {
  let url = '/v1/search/items?category=' + category + '&limit=' + limit + '&sortType=' + sort;
  if (cursor) {
    url += '&cursor=' + encodeURIComponent(cursor);
  }
  if (query) {
    url += '&keyword='+encodeURIComponent(query);
  }
  if (subCategory) {
    url += '&subcategory=' + encodeURIComponent(subCategory);
  }
  if (creatorType && creatorId) {
    url += '&creatorTargetId=' + creatorId +'&creatorType=' + creatorType;
  }
  const oldPromise = request('GET', getFullUrl('catalog', url)).then(d => d.data);
  if (cursor) return oldPromise;
  const params = new URLSearchParams({ op: 'search', category: category || '', subcategory: subCategory || '', keyword: query || '', limit: String(limit || 28) });
  const [oldRes, dbRes] = await Promise.all([oldPromise.catch(() => null), dbJson('/api/catalog-items?' + params.toString())]);
  const dbItems = dbRes && Array.isArray(dbRes.data) ? dbRes.data : [];
  if (!oldRes) {
    if (dbRes) return { data: dbItems, nextPageCursor: dbRes.nextPageCursor || null, previousPageCursor: null };
    throw new Error('Catalog error');
  }
  const seen = new Set(dbItems.map(i => i.id));
  oldRes.data = dbItems.concat((oldRes.data || []).filter(i => !seen.has(i.id)));
  return oldRes;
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
  let res = null;
  let oldError = null;
  while (true) {
    try {
      res = await request('POST', getFullUrl('catalog', '/v1/catalog/items/details'), {
        items: assetIdArray.map(v => {
          return {
            itemType: 'Asset',
            id: v,
          }
        })
      });
      for (const item of res.data.data) {
        if (typeof item.isForSale === 'undefined') {
          item.isForSale = (item.unitsAvailableForConsumption !== 0 && typeof item.price === 'number' && typeof item.lowestPrice === 'undefined');
        }
      }
      break;
    } catch (e) {
      // @ts-ignore
      if (e.response && e.response.status === 429 && process.browser) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
        continue;
      }
      oldError = e;
      res = null;
      break;
    }
  }
  // Ids the old backend did not return may be our own items (Supabase catalog_items)
  const found = new Set(res && res.data && res.data.data ? res.data.data.map(x => Number(x.id)) : []);
  const missing = assetIdArray.filter(v => !found.has(Number(v)));
  if (missing.length) {
    const dbRes = await dbJson('/api/catalog-items?op=details', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: missing }),
    });
    if (dbRes && Array.isArray(dbRes.data) && dbRes.data.length) {
      if (!res) res = { data: { data: [] } };
      res.data.data = res.data.data.concat(dbRes.data);
    }
  }
  if (!res) throw oldError;
  return res;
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
