import test from 'node:test';
import assert from 'node:assert/strict';
import { sellerVmPlans, applySellerVmPlan, validateSellerVmForm } from '../src/app/lib/sellerVmForm.mjs';

const pkg = {id:'pkg',name:'VPS',isActive:true,fulfillmentType:'AUTO',nodeId:'node',vcpu:2,ramMb:2048,diskGb:30};
test('seller packages include single specs and active variants assigned to this node', () => {
  const packages = [pkg, {...pkg,id:'other',nodeId:'other'}, {...pkg,id:'archived',isActive:false},
    {...pkg,id:'deleted',deletedAt:'2026-11-24'}, {...pkg,id:'manual',fulfillmentType:'MANUAL'},
    {...pkg,id:'variants',productType:'VARIANT',variants:[
      {id:'local',name:'Small',isActive:true,vcpu:1,ramMb:1024,diskGb:20},
      {id:'remote',name:'Remote',isActive:true,nodeId:'other'},
      {id:'hidden',isActive:false},
    ]}, {...pkg,id:'override',nodeId:'other',productType:'VARIANT',variants:[{id:'here',name:'Here',nodeId:'node',isActive:true,vcpu:4,ramMb:4096,diskGb:40}]}];
  const plans = sellerVmPlans(packages, 'node');
  assert.deepEqual(plans.map(p=>p.key), ['pkg','variants:local','override:here']);
  assert.equal(plans[1].name, 'VPS · Small');
  assert.equal(plans[2].vcpu,4);
});
test('auto node packages override fixed routing and are not filtered by marketplace stock', () => {
  const plans = sellerVmPlans([{...pkg,stock:0,nodeId:'old',autoSelectNode:true},
    {...pkg,id:'multi',autoSelectNode:true,productType:'VARIANT',variants:[
      {...pkg,id:'automatic',nodeId:null}, {...pkg,id:'elsewhere',nodeId:'other'},
    ]}], 'node');
  assert.deepEqual(plans.map(p=>p.key),['pkg','multi:automatic','multi:elsewhere']);
});
test('choosing a plan fills exact resources and preserves hostname, OS, and network', () => {
  const form={hostname:'demo',osImageId:'os',ipBlockId:'ip',vcpu:1,ramMb:1024,diskGb:20};
  assert.deepEqual(applySellerVmPlan(form,pkg),{...form,vcpu:2,ramMb:2048,diskGb:30});
});
test('a plan below template minimum or above node capacity cannot be submitted', () => {
  const form={hostname:'demo',osImageId:'os',ipBlockId:'ip',vcpu:4,ramMb:2048,diskGb:20};
  const options={supported:true,templates:[{id:'os',minRamMb:4096,minDiskGb:30}],blocks:[{id:'ip',free:1}],limits:{maxVcpu:2,maxRamMb:8192,maxDiskGb:100}};
  assert.deepEqual(validateSellerVmForm(form,options).errors,{vcpu:'invalidNumber',ramMb:'invalidNumber',diskGb:'diskMinimum'});
});
