// services/PrintService.js - USING EXPO-PRINT

import { get, ref } from 'firebase/database';
import { auth, db } from './../config/firebaseconfig';

console.log('🖨️ Using Expo Print API');

// ==========================================
// HELPER: Fetch Restaurant Info
// ==========================================
export const getRestaurantInfo = async (restaurantId) => {
  try {
    const user = auth.currentUser;
    if (!user || !restaurantId) {
      return getDefaultRestaurantInfo();
    }

    const userInfoRef = ref(db, `MezaMix/${user.uid}/userInfo`);
    const userInfoSnapshot = await get(userInfoRef);
    
    const restaurantRef = ref(db, `MezaMix/${user.uid}/restaurants/${restaurantId}`);
    const restaurantSnapshot = await get(restaurantRef);
    
    let restaurantInfo = {
      name: 'MezaMix Restaurant',
      location: 'Arusha, Tanzania',
      phoneNumber: '0123 456 789',
      currency: 'TZS'
    };

    if (userInfoSnapshot.exists()) {
      const userInfo = userInfoSnapshot.val();
      restaurantInfo.name = userInfo.displayName || restaurantInfo.name;
      restaurantInfo.location = userInfo.location || restaurantInfo.location;
      restaurantInfo.phoneNumber = userInfo.phoneNumber || restaurantInfo.phoneNumber;
    }

    if (restaurantSnapshot.exists()) {
      const restaurant = restaurantSnapshot.val();
      if (restaurant.name) restaurantInfo.name = restaurant.name;
      if (restaurant.location) restaurantInfo.location = restaurant.location;
      if (restaurant.phoneNumber) restaurantInfo.phoneNumber = restaurant.phoneNumber;
      if (restaurant.currency) restaurantInfo.currency = restaurant.currency;
    }

    return restaurantInfo;
    
  } catch (error) {
    console.error('Error fetching restaurant info:', error);
    return getDefaultRestaurantInfo();
  }
};

const getDefaultRestaurantInfo = () => ({
  name: 'MezaMix Restaurant',
  location: 'Arusha, Tanzania',
  phoneNumber: '0123 456 789',
  currency: 'TZS'
});

const formatCurrency = (amount) => {
  return amount?.toLocaleString() || '0';
};

// ==========================================
// GENERATE KITCHEN TICKET HTML
// ==========================================
const generateKitchenTicketHTML = (order, restaurantInfo) => {
  const time = new Date(order.createdAt).toLocaleTimeString('sw-TZ', {
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const totalItems = order.items.reduce((sum, item) => sum + item.quantity, 0);
  
  const itemsHTML = order.items.map((item, i) => `
    <div style="margin: 10px 0; padding: 10px 0; border-bottom: 1px dashed #999;">
      <div style="font-size: 18px; font-weight: bold;">
        ${i + 1}. ${item.quantity}x ${item.name}
      </div>
      ${item.notes ? `<div style="margin-top: 5px; color: #666; font-size: 14px;">Notes: ${item.notes}</div>` : ''}
    </div>
  `).join('');
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
      <style>
        body {
          font-family: 'Courier New', monospace;
          padding: 20px;
          margin: 0;
        }
        .header {
          text-align: center;
          margin-bottom: 20px;
        }
        .title {
          font-size: 24px;
          font-weight: bold;
          margin: 10px 0;
        }
        .time {
          font-size: 32px;
          font-weight: bold;
          margin: 20px 0;
        }
        .info {
          font-size: 16px;
          margin: 5px 0;
        }
        .section {
          margin: 20px 0;
          padding: 15px 0;
          border-top: 2px solid #000;
          border-bottom: 2px solid #000;
        }
        .total {
          text-align: center;
          font-size: 20px;
          font-weight: bold;
          margin: 20px 0;
          padding: 15px;
          border: 2px solid #000;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div style="font-size: 18px; font-weight: bold;">${restaurantInfo.name}</div>
        <div class="title">KITCHEN TICKET</div>
        <div class="time">${time}</div>
      </div>
      
      <div class="info"><strong>ORDER:</strong> ${order.orderNumber}</div>
      <div class="info"><strong>SERVER:</strong> ${order.sellerName}</div>
      ${order.table ? `<div class="info"><strong>TABLE:</strong> ${order.table}</div>` : ''}
      
      <div class="section">
        <div style="font-size: 18px; font-weight: bold; margin-bottom: 15px;">ITEMS:</div>
        ${itemsHTML}
      </div>
      
      <div class="total">
        TOTAL ITEMS: ${totalItems}
      </div>
    </body>
    </html>
  `;
};

// ==========================================
// GENERATE CUSTOMER RECEIPT HTML
// ==========================================
const generateCustomerReceiptHTML = (order, restaurantInfo) => {
  const date = new Date(order.createdAt).toLocaleDateString('sw-TZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const time = new Date(order.createdAt).toLocaleTimeString('sw-TZ', {
    hour: '2-digit',
    minute: '2-digit'
  });
  
  const itemsHTML = order.items.map(item => {
    const itemTotal = item.price * item.quantity;
    return `
      <tr>
        <td style="padding: 8px 0; border-bottom: 1px solid #ddd;">${item.name}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #ddd; text-align: center;">${item.quantity}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #ddd; text-align: right;">${formatCurrency(item.price)}</td>
        <td style="padding: 8px 0; border-bottom: 1px solid #ddd; text-align: right; font-weight: bold;">${formatCurrency(itemTotal)}</td>
      </tr>
    `;
  }).join('');
  
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no" />
      <style>
        body {
          font-family: Arial, sans-serif;
          padding: 20px;
          margin: 0;
        }
        .header {
          text-align: center;
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #000;
        }
        .company-name {
          font-size: 22px;
          font-weight: bold;
          margin-bottom: 5px;
        }
        .company-info {
          font-size: 14px;
          color: #666;
        }
        .receipt-title {
          font-size: 20px;
          font-weight: bold;
          margin: 15px 0;
        }
        .info-section {
          margin: 15px 0;
          padding: 10px 0;
          border-bottom: 1px solid #ddd;
        }
        .info-row {
          display: flex;
          justify-content: space-between;
          margin: 5px 0;
          font-size: 14px;
        }
        table {
          width: 100%;
          border-collapse: collapse;
          margin: 20px 0;
        }
        th {
          background-color: #f8f9fa;
          padding: 10px 0;
          text-align: left;
          font-size: 14px;
          border-bottom: 2px solid #000;
        }
        th:nth-child(2), th:nth-child(3), th:nth-child(4) {
          text-align: right;
        }
        .total-section {
          margin-top: 20px;
          padding: 15px 0;
          border-top: 2px solid #000;
        }
        .total-row {
          display: flex;
          justify-content: space-between;
          font-size: 20px;
          font-weight: bold;
          margin: 10px 0;
        }
        .payment-status {
          text-align: center;
          margin: 20px 0;
          padding: 15px;
          border: 2px solid #000;
          font-weight: bold;
          font-size: 16px;
        }
        .footer {
          text-align: center;
          margin-top: 30px;
          padding-top: 15px;
          border-top: 1px solid #ddd;
        }
        .thank-you {
          font-size: 18px;
          font-weight: bold;
          margin-bottom: 5px;
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="company-name">${restaurantInfo.name}</div>
        <div class="company-info">${restaurantInfo.location}</div>
        <div class="company-info">${restaurantInfo.phoneNumber}</div>
        <div class="receipt-title">RISITI / RECEIPT</div>
      </div>
      
      <div class="info-section">
        <div class="info-row">
          <span>Mhudumu:</span>
          <span><strong>${order.sellerName}</strong></span>
        </div>
        <div class="info-row">
          <span>Tarehe:</span>
          <span><strong>${date}</strong></span>
        </div>
        <div class="info-row">
          <span>Muda:</span>
          <span><strong>${time}</strong></span>
        </div>
        ${order.table ? `
        <div class="info-row">
          <span>Meza:</span>
          <span><strong>${order.table}</strong></span>
        </div>
        ` : ''}
        <div class="info-row">
          <span>Order:</span>
          <span><strong>${order.orderNumber}</strong></span>
        </div>
      </div>
      
      <table>
        <thead>
          <tr>
            <th>Bidhaa</th>
            <th style="text-align: center;">Idadi</th>
            <th style="text-align: right;">Bei</th>
            <th style="text-align: right;">Jumla</th>
          </tr>
        </thead>
        <tbody>
          ${itemsHTML}
        </tbody>
      </table>
      
      <div class="total-section">
        <div class="total-row">
          <span>JUMLA:</span>
          <span>${formatCurrency(order.total)} ${restaurantInfo.currency}</span>
        </div>
      </div>
      
      <div class="payment-status">
        ${order.completed ? '✓ IMELIPWA / PAID' : '⏳ PENDING'}
      </div>
      
      <div class="footer">
        <div class="thank-you">ASANTE!</div>
        <div>Karibu tena</div>
      </div>
    </body>
    </html>
  `;
};

// ==========================================
// PUBLIC FUNCTIONS
// ==========================================

export const printKitchenTicket = async (order, restaurantId) => {
  try {
    const restaurantInfo = await getRestaurantInfo(restaurantId);
    const html = generateKitchenTicketHTML(order, restaurantInfo);
    
    await Print.printAsync({ html });
    
    return { success: true, method: 'print' };
  } catch (error) {
    console.error('Kitchen ticket error:', error);
    return { success: false, error: error.message };
  }
};

export const printCustomerReceipt = async (order, restaurantId) => {
  try {
    const restaurantInfo = await getRestaurantInfo(restaurantId);
    const html = generateCustomerReceiptHTML(order, restaurantInfo);
    
    await Print.printAsync({ html });
    
    return { success: true, method: 'print' };
  } catch (error) {
    console.error('Customer receipt error:', error);
    return { success: false, error: error.message };
  }
};

export const testPrinter = async () => {
  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <style>
        body {
          font-family: Arial, sans-serif;
          text-align: center;
          padding: 40px;
        }
        h1 { font-size: 32px; color: #FF6B35; }
        p { font-size: 18px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <h1>PRINTER TEST</h1>
      <p>Ikiwa unasoma hii,<br/>printer inafanya kazi vizuri!</p>
      <p><strong>MezaMix POS</strong></p>
      <p>${new Date().toLocaleString('sw-TZ')}</p>
    </body>
    </html>
  `;
  
  try {
    await Print.printAsync({ html });
    return { success: true, method: 'print' };
  } catch (error) {
    return { success: false, error: error.message };
  }
};

export const getPrinterInfo = () => {
  return {
    sunmiPrinter: false,
    bluetoothPrinter: false,
    escposPrinter: false,
    hasPrinter: true, // expo-print always available
    printMethod: 'expo-print'
  };
};

// Not used with expo-print, but kept for compatibility
export const getBluetoothPrinters = async () => {
  return { success: false, error: 'expo-print uses system print dialog' };
};

export const connectBluetoothPrinter = async () => {
  return { success: false, error: 'expo-print uses system print dialog' };
};