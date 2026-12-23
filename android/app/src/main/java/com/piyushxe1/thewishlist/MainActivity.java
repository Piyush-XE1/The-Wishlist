package com.piyushxe1.thewishlist;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WishBridgePlugin.class);
        // BridgeActivity replays the launch intent through onNewIntent, so shares on cold start land there too.
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        receiveShare(intent);
    }

    private void receiveShare(Intent intent) {
        if (ShareIntake.isShare(intent)) ShareIntake.read(this, intent, WishBridgePlugin::deliverShare);
    }
}
