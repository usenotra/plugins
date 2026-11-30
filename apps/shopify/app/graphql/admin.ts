export const SHOP_INFO_QUERY = `#graphql
  query NotraShopInfo {
    shop {
      name
      description
      myshopifyDomain
      primaryDomain { host url }
      shopPolicies { title url }
    }
    currentAppInstallation { id }
  }
`;

const PRODUCT_FIELDS = `#graphql
  fragment NotraProductFields on Product {
    id
    title
    handle
    descriptionHtml
    productType
    vendor
    onlineStoreUrl
    seo { title description }
    priceRangeV2 { minVariantPrice { amount currencyCode } }
    media(first: 10) { nodes { alt mediaContentType } }
    variants(first: 10) { nodes { barcode sku } }
  }
`;

export const PRODUCTS_QUERY = `#graphql
  ${PRODUCT_FIELDS}
  query NotraProducts($first: Int!, $after: String) {
    products(first: $first, after: $after, query: "status:active", sortKey: UPDATED_AT, reverse: true) {
      nodes { ...NotraProductFields }
      pageInfo { hasNextPage endCursor }
    }
  }
`;

export const PRODUCT_BY_HANDLE_QUERY = `#graphql
  ${PRODUCT_FIELDS}
  query NotraProductByHandle($handle: String!) {
    productByIdentifier(identifier: { handle: $handle }) { ...NotraProductFields }
  }
`;

export const ARTICLES_QUERY = `#graphql
  query NotraArticles($first: Int!, $after: String) {
    articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
      nodes {
        id
        title
        handle
        body
        summary
        publishedAt
        isPublished
        tags
        author { name }
        image { altText }
        blog { handle title }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
`;

export const STORE_INDEX_QUERY = `#graphql
  query NotraStoreIndex {
    collections(first: 50, sortKey: TITLE) { nodes { title handle description } }
    pages(first: 50, query: "published_status:published") { nodes { title handle bodySummary } }
  }
`;

export const ORDERS_QUERY = `#graphql
  query NotraOrders($first: Int!, $after: String, $query: String!) {
    orders(first: $first, after: $after, query: $query, sortKey: CREATED_AT, reverse: true) {
      nodes {
        id
        name
        createdAt
        totalPriceSet { shopMoney { amount currencyCode } }
        customerJourneySummary {
          firstVisit { referrerUrl landingPage }
          lastVisit { referrerUrl landingPage }
        }
      }
      pageInfo { hasNextPage endCursor }
    }
  }
`;

export const METAFIELDS_SET_MUTATION = `#graphql
  mutation NotraMetafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) { userErrors { field message } }
  }
`;

export const METAFIELDS_DELETE_MUTATION = `#graphql
  mutation NotraMetafieldsDelete($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) { userErrors { field message } }
  }
`;

export const URL_REDIRECTS_QUERY = `#graphql
  query NotraUrlRedirects($query: String!) {
    urlRedirects(first: 5, query: $query) { nodes { id path target } }
  }
`;

export const URL_REDIRECT_CREATE_MUTATION = `#graphql
  mutation NotraUrlRedirectCreate($urlRedirect: UrlRedirectInput!) {
    urlRedirectCreate(urlRedirect: $urlRedirect) {
      urlRedirect { id }
      userErrors { field message }
    }
  }
`;

export const URL_REDIRECT_DELETE_MUTATION = `#graphql
  mutation NotraUrlRedirectDelete($id: ID!) {
    urlRedirectDelete(id: $id) { userErrors { field message } }
  }
`;
