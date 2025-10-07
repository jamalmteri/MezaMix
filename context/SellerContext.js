// app/context/SellerContext.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';

const SellerContext = createContext();

export const useSellerContext = () => {
  const context = useContext(SellerContext);
  if (!context) {
    throw new Error('useSellerContext lazima itumike ndani ya SellerProvider');
  }
  return context;
};

export const SellerProvider = ({ children }) => {
  const [sellerSession, setSellerSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSession();
  }, []);

  const loadSession = async () => {
    try {
      console.log('🔍 Checking for existing seller session...');
      const sessionData = await AsyncStorage.getItem('@seller_session');
      
      if (sessionData) {
        const session = JSON.parse(sessionData);
        console.log('✅ Session loaded:', session.sellerName);
        setSellerSession(session);
      } else {
        console.log('ℹ️ No existing session');
      }
    } catch (error) {
      console.error('Error loading session:', error);
    } finally {
      setLoading(false);
    }
  };

  const loginSeller = async (sellerData) => {
    try {
      const session = {
        sellerId: sellerData.id,
        sellerName: sellerData.name,
        restaurantId: sellerData.restaurantId,
        restaurantName: sellerData.restaurantName,
        phoneNumber: sellerData.phoneNumber,
        loginTime: new Date().toISOString(),
      };

      await AsyncStorage.setItem('@seller_session', JSON.stringify(session));
      setSellerSession(session);
      
      console.log('✅ Seller logged in:', session.sellerName);
      return true;
    } catch (error) {
      console.error('Error saving session:', error);
      return false;
    }
  };

  const logoutSeller = async () => {
    try {
      await AsyncStorage.removeItem('@seller_session');
      setSellerSession(null);
      console.log('✅ Seller logged out');
      return true;
    } catch (error) {
      console.error('Error logging out:', error);
      return false;
    }
  };

  const value = {
    sellerSession,
    loading,
    loginSeller,
    logoutSeller,
    isLoggedIn: !!sellerSession,
  };

  return (
    <SellerContext.Provider value={value}>
      {children}
    </SellerContext.Provider>
  );
};