import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publicVmAddress, inventoryVmAddress} from '../src/app/lib/vmAddress.mjs';
test('public NAT endpoint includes its login port',()=>assert.equal(publicVmAddress({ipAddress:'192.168.1.10',publicAccess:{host:'31.56.30.87',loginPort:10010}}),'31.56.30.87:10010'));
test('private, link-local and CGNAT addresses never masquerade as public access',()=>{for(const ipAddress of ['192.168.1.10','10.0.0.1','172.16.2.1','100.64.0.1','169.254.1.1','127.0.0.1','0.0.0.0'])assert.equal(publicVmAddress({ipAddress}),null)});
test('direct public addresses and seller inventory use the same display rule',()=>{assert.equal(publicVmAddress({ipAddress:'31.56.30.87'}),'31.56.30.87');assert.equal(inventoryVmAddress({sellerVm:{ipAddress:'192.168.1.10'},publicAccess:{host:'31.56.30.87',loginPort:10010}}),'31.56.30.87:10010')});
test('managed buyer inventory shows confirmed public endpoint rather than internal IP',()=>assert.equal(inventoryVmAddress({managed:true,managedBy:{ipAddress:'192.168.1.2'},publicAccess:{host:'31.56.195.2',loginPort:10002}}),'31.56.195.2:10002'));
test('managed NAT without confirmed access never presents the private IP as connectable',()=>assert.equal(inventoryVmAddress({managed:true,managedBy:{ipAddress:'192.168.1.2'}}),null));
